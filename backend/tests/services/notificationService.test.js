import { jest } from '@jest/globals';

const mockQuery = jest.fn();

jest.unstable_mockModule('../../src/config/database.js', () => ({
  default: {
    query: mockQuery,
  },
}));

const { createNotification } = await import('../../src/services/notificationService.js');

describe('notificationService dedupe behavior', () => {
  beforeEach(() => {
    mockQuery.mockReset();
  });

  test('dedupe key prevents duplicate active unread rows for same recipient + event + related entity', async () => {
    mockQuery.mockResolvedValue({
      rows: [{
        id: 9,
        user_id: 1,
        type: 'schedule_proposed',
        related_schedule_id: 12,
        is_read: false,
      }],
    });

    await createNotification(1, {
      type: 'schedule_proposed',
      message: 'Plan ready',
      relatedScheduleId: 12,
    });

    expect(mockQuery).toHaveBeenCalledWith(
      expect.stringContaining('ON CONFLICT'),
      expect.any(Array)
    );
  });

  test('dedupe key returns existing/upserted row instead of creating a second unread row', async () => {
    mockQuery
      .mockResolvedValueOnce({
        rows: [{
          id: 15,
          user_id: 1,
          type: 'schedule_proposed',
          related_schedule_id: 41,
          is_read: false,
        }],
      })
      .mockResolvedValueOnce({
        rows: [{
          id: 15,
          user_id: 1,
          type: 'schedule_proposed',
          related_schedule_id: 41,
          is_read: false,
        }],
      });

    const first = await createNotification(1, {
      type: 'schedule_proposed',
      message: 'First',
      relatedScheduleId: 41,
    });
    const second = await createNotification(1, {
      type: 'schedule_proposed',
      message: 'Duplicate attempt',
      relatedScheduleId: 41,
    });

    expect(first.id).toBe(15);
    expect(second.id).toBe(15);
    expect(mockQuery).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining('ON CONFLICT'),
      expect.any(Array)
    );
  });
});
