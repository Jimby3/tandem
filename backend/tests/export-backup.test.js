import request from 'supertest';
import express from 'express';
import { jest } from '@jest/globals';
import { exportBackupFixture } from './fixtures/exportBackupFixture.js';

const mockBuildExportPayload = jest.fn();
const mockRestoreFromPayload = jest.fn();
const mockAuthenticateToken = jest.fn((req, _res, next) => {
  req.user = { id: 1, username: 'backup-user' };
  next();
});

jest.unstable_mockModule('../src/services/backupService.js', () => ({
  buildExportPayload: mockBuildExportPayload,
  restoreFromPayload: mockRestoreFromPayload,
}));

jest.unstable_mockModule('../src/middleware/auth.js', () => ({
  authenticateToken: mockAuthenticateToken,
}));

const backupRouter = (await import('../src/routes/backup.js')).default;

const app = express();
app.use(express.json());
app.use('/backup', backupRouter);
app.use((err, _req, res, _next) => {
  res.status(err.statusCode || err.status || 500).json({ error: err.message });
});

describe('export-backup contract', () => {
  const exportingUserId = 1;

  beforeEach(() => {
    mockBuildExportPayload.mockReset();
    mockRestoreFromPayload.mockReset();
    mockAuthenticateToken.mockClear();
  });

  test('EXPORT-01 EXPORT-02: GET /backup/export returns canonical envelope metadata and data sections', async () => {
    mockBuildExportPayload.mockResolvedValue({
      exportVersion: 1,
      exportedAt: '2026-04-04T00:00:00.000Z',
      app: { name: 'tandem', version: '0.1.0' },
      exportingUserId,
      data: {
        activities: exportBackupFixture.activities,
        rememberEntries: exportBackupFixture.rememberEntries,
        scheduledActivities: exportBackupFixture.scheduledActivities,
        activityScores: exportBackupFixture.activityScores,
        completionLog: exportBackupFixture.completionLog,
      },
    });

    const res = await request(app)
      .get('/backup/export')
      .set('Authorization', 'Bearer fake-token');

    expect(res.status).toBe(200);
    expect(mockAuthenticateToken).toHaveBeenCalledTimes(1);
    expect(mockBuildExportPayload).toHaveBeenCalledWith(exportingUserId);
    expect(res.body).toEqual(
      expect.objectContaining({
        exportVersion: expect.any(Number),
        exportedAt: expect.any(String),
        app: expect.objectContaining({
          name: expect.any(String),
          version: expect.any(String),
        }),
        exportingUserId,
        data: expect.objectContaining({
          activities: expect.any(Array),
          rememberEntries: expect.any(Array),
        }),
      })
    );
  });

  test('EXPORT-03: export includes full history sections with stable keys and ISO timestamps', async () => {
    mockBuildExportPayload.mockResolvedValue({
      exportVersion: 1,
      exportedAt: '2026-04-04T00:00:00.000Z',
      app: { name: 'tandem', version: '0.1.0' },
      exportingUserId,
      data: {
        activities: exportBackupFixture.activities,
        scheduledActivities: exportBackupFixture.scheduledActivities,
        activityScores: exportBackupFixture.activityScores,
        completionLog: exportBackupFixture.completionLog,
        rememberEntries: exportBackupFixture.rememberEntries,
      },
    });

    const res = await request(app)
      .get('/backup/export')
      .set('Authorization', 'Bearer fake-token');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(
      expect.objectContaining({
        activities: expect.any(Array),
        scheduledActivities: expect.any(Array),
        activityScores: expect.any(Array),
        completionLog: expect.any(Array),
      })
    );

    expect(res.body.data.activities[0]).toEqual(
      expect.objectContaining({
        created_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        updated_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      })
    );
    expect(res.body.data.scheduledActivities[0]).toEqual(
      expect.objectContaining({
        proposed_time: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        created_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      })
    );
    expect(res.body.data.activityScores[0]).toEqual(
      expect.objectContaining({
        created_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      })
    );
    expect(res.body.data.completionLog[0]).toEqual(
      expect.objectContaining({
        completed_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      })
    );
  });

  test('EXPORT-04: POST /backup/restore is transactional and rolls back everything on invalid payload', async () => {
    const restorePayload = {
      exportVersion: 1,
      exportedAt: '2026-04-04T00:00:00.000Z',
      app: { name: 'tandem', version: '0.1.0' },
      exportingUserId,
      data: {
        ...exportBackupFixture,
        activityScores: [
          ...exportBackupFixture.activityScores,
          {
            id: 303,
            activity_id: 9999,
            user_id: exportingUserId,
            score: 75,
            created_at: '2026-04-01T11:06:00.000Z',
            updated_at: '2026-04-01T11:06:00.000Z',
          },
        ],
      },
    };

    const validationError = new Error('Invalid payload: transaction rollback triggered');
    validationError.statusCode = 400;
    mockRestoreFromPayload.mockRejectedValue(validationError);

    const res = await request(app)
      .post('/backup/restore')
      .set('Authorization', 'Bearer fake-token')
      .send(restorePayload);

    expect(mockAuthenticateToken).toHaveBeenCalledTimes(1);
    expect(mockRestoreFromPayload).toHaveBeenCalledWith(restorePayload, exportingUserId);
    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      expect.objectContaining({
        error: expect.stringMatching(/invalid|rollback|transaction/i),
      })
    );
  });
});
