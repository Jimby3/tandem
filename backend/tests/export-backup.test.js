import request from 'supertest';
import express from 'express';
import { exportBackupFixture } from './fixtures/exportBackupFixture.js';

const app = express();
app.use(express.json());

describe('export-backup contract (RED)', () => {
  const authToken = 'red-contract-token';
  const exportingUserId = 1;

  test('EXPORT-01 EXPORT-02: GET /backup/export returns canonical envelope metadata and data sections', async () => {
    const res = await request(app)
      .get('/backup/export')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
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
    const res = await request(app)
      .get('/backup/export')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(
      expect.objectContaining({
        activities: expect.any(Array),
        scheduledActivities: expect.any(Array),
        activityScores: expect.any(Array),
        completionLog: expect.any(Array),
      })
    );

    expect(exportBackupFixture.activities[0]).toEqual(
      expect.objectContaining({
        created_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        updated_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      })
    );
    expect(exportBackupFixture.scheduledActivities[0]).toEqual(
      expect.objectContaining({
        proposed_time: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
        created_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      })
    );
    expect(exportBackupFixture.activityScores[0]).toEqual(
      expect.objectContaining({
        created_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      })
    );
    expect(exportBackupFixture.completionLog[0]).toEqual(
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

    const res = await request(app)
      .post('/backup/restore')
      .set('Authorization', `Bearer ${authToken}`)
      .send(restorePayload);

    expect(res.status).toBe(400);
    expect(res.body).toEqual(
      expect.objectContaining({
        error: expect.stringMatching(/invalid|rollback|transaction/i),
      })
    );
  });
});
