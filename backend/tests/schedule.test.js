import { jest } from '@jest/globals';
import fs from 'fs/promises';
import path from 'path';

const mockQuery = jest.fn();
const mockClient = {
  query: mockQuery,
  release: jest.fn(),
};
const mockConnect = jest.fn(async () => mockClient);

jest.unstable_mockModule('../src/config/database.js', () => ({
  default: {
    connect: mockConnect,
    query: mockQuery,
  },
}));

const mockCreateCalendarEvent = jest.fn();
const mockDeleteCalendarEvent = jest.fn();
const mockUpdateCalendarEvent = jest.fn();
const mockCheckConflicts = jest.fn();
const mockCreateNotification = jest.fn();
const mockSendImmediatePush = jest.fn();

jest.unstable_mockModule('../src/services/calendarService.js', () => ({
  createCalendarEvent: mockCreateCalendarEvent,
  deleteCalendarEvent: mockDeleteCalendarEvent,
  updateCalendarEvent: mockUpdateCalendarEvent,
  checkConflicts: mockCheckConflicts,
}));

jest.unstable_mockModule('../src/services/notificationService.js', () => ({
  createNotification: mockCreateNotification,
  sendImmediatePushToUser: mockSendImmediatePush,
}));

const scheduleService = await import('../src/services/scheduleService.js');

describe('scheduleService calendar lifecycle behaviors', () => {
  beforeEach(() => {
    mockQuery.mockReset();
    mockClient.release.mockReset();
    mockConnect.mockClear();
    mockCreateCalendarEvent.mockClear();
    mockDeleteCalendarEvent.mockClear();
    mockUpdateCalendarEvent.mockClear();
    mockCheckConflicts.mockClear();
    mockCreateNotification.mockClear();
    mockSendImmediatePush.mockClear();
    mockCreateCalendarEvent.mockResolvedValue({ id: 'evt-default' });
    mockDeleteCalendarEvent.mockResolvedValue(undefined);
    mockUpdateCalendarEvent.mockResolvedValue({ id: 'evt-default' });
    mockCheckConflicts.mockResolvedValue([]);
    mockCreateNotification.mockResolvedValue({ id: 1 });
    mockSendImmediatePush.mockResolvedValue({ sent: true });
  });

  describe('confirmSchedule', () => {
    test('creates one event per partner and stores event ids', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 55,
              activity_id: 99,
              status: 'Pending',
              proposed_by_user_id: 1,
              proposed_time: '2026-04-15T14:00:00.000Z',
              end_time: '2026-04-15T15:00:00.000Z',
              proposer_calendar_event_id: null,
              partner_calendar_event_id: null,
              title: 'Dinner Date',
              description: 'At favorite spot',
              address: '123 Main St',
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [{ id: 55, status: 'Confirmed', confirmed_by_user_id: 2 }] }) // update schedule
        .mockResolvedValueOnce({ rows: [] }) // update activity
        .mockResolvedValueOnce({ rows: [] }) // update event ids
        .mockResolvedValueOnce(undefined); // COMMIT

      mockCreateCalendarEvent
        .mockResolvedValueOnce({ id: 'evt-proposer' })
        .mockResolvedValueOnce({ id: 'evt-partner' });

      const result = await scheduleService.confirmSchedule(55, 2);

      expect(result.status).toBe('Confirmed');
      expect(mockCreateCalendarEvent).toHaveBeenCalledTimes(2);
      expect(mockCreateCalendarEvent).toHaveBeenNthCalledWith(
        1,
        1,
        expect.objectContaining({
          title: 'Dinner Date',
          description: 'At favorite spot',
        })
      );
      expect(mockCreateCalendarEvent).toHaveBeenNthCalledWith(
        2,
        2,
        expect.objectContaining({
          title: 'Dinner Date',
          description: 'At favorite spot',
        })
      );
      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('SET proposer_calendar_event_id = $1'),
        ['evt-proposer', 'evt-partner', 55]
      );
      expect(mockCreateNotification).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          type: 'schedule_confirmed',
          relatedActivityId: 99,
          relatedScheduleId: 55,
        })
      );
      expect(mockSendImmediatePush).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          type: 'schedule_confirmed',
        })
      );
    });

    test('does not re-create events when already synced ids exist', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 12,
              activity_id: 50,
              status: 'Pending',
              proposed_by_user_id: 1,
              proposer_calendar_event_id: 'existing-proposer',
              partner_calendar_event_id: 'existing-partner',
              title: 'Movie Night',
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [{ id: 12, status: 'Confirmed', confirmed_by_user_id: 2 }] }) // update schedule
        .mockResolvedValueOnce({ rows: [] }) // update activity
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await scheduleService.confirmSchedule(12, 2);
      expect(result.status).toBe('Confirmed');
      expect(mockCreateCalendarEvent).not.toHaveBeenCalled();
      expect(mockCreateNotification).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          type: 'schedule_confirmed',
          relatedActivityId: 50,
          relatedScheduleId: 12,
        })
      );
    });
  });

  describe('cancelSchedule', () => {
    test('deletes both synced events when cancelling confirmed schedule', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 88,
              activity_id: 9,
              proposed_by_user_id: 1,
              confirmed_by_user_id: 2,
              proposer_calendar_event_id: 'evt-1',
              partner_calendar_event_id: 'evt-2',
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [{ id: 88, status: 'Cancelled' }] }) // update schedule
        .mockResolvedValueOnce({ rows: [] }) // update activity
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await scheduleService.cancelSchedule(88, 1);
      expect(result.status).toBe('Cancelled');
      expect(mockDeleteCalendarEvent).toHaveBeenCalledTimes(2);
      expect(mockDeleteCalendarEvent).toHaveBeenCalledWith(1, 'evt-1');
      expect(mockDeleteCalendarEvent).toHaveBeenCalledWith(2, 'evt-2');
    });

    test('continues cancellation when delete returns not found', async () => {
      const notFoundError = new Error('Not Found');
      notFoundError.code = 404;
      mockDeleteCalendarEvent.mockRejectedValueOnce(notFoundError).mockResolvedValueOnce(undefined);

      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 77,
              activity_id: 4,
              proposed_by_user_id: 1,
              confirmed_by_user_id: 2,
              proposer_calendar_event_id: 'evt-1',
              partner_calendar_event_id: 'evt-2',
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [{ id: 77, status: 'Cancelled' }] }) // update schedule
        .mockResolvedValueOnce({ rows: [] }) // update activity
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await scheduleService.cancelSchedule(77, 2);
      expect(result.status).toBe('Cancelled');
      expect(mockDeleteCalendarEvent).toHaveBeenCalledTimes(2);
    });
  });

  describe('proposeSchedule', () => {
    test('derives end_time from duration_minutes when duration exists', async () => {
      const proposedTime = '2026-05-02T10:00:00.000Z';
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [{ duration_minutes: 90 }] }) // activity lookup
        .mockResolvedValueOnce({
          rows: [
            {
              id: 2,
              status: 'Pending',
              proposed_time: proposedTime,
            },
          ],
        }) // insert schedule
        .mockResolvedValueOnce({ rows: [{ id: 2 }] }) // partner lookup
        .mockResolvedValueOnce(undefined); // COMMIT

      await scheduleService.proposeSchedule(9, proposedTime, 1);

      const [, conflictStart, conflictEnd] = mockCheckConflicts.mock.calls[0];
      expect(conflictStart).toBe(proposedTime);
      expect(new Date(conflictEnd).toISOString()).toBe('2026-05-02T11:30:00.000Z');
    });

    test('checks conflicts using one-hour fallback when activity duration is null', async () => {
      const proposedTime = '2026-05-02T10:00:00.000Z';
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [{ duration_minutes: null }] }) // activity lookup
        .mockResolvedValueOnce({
          rows: [
            {
              id: 1,
              status: 'Pending',
              proposed_time: proposedTime,
            },
          ],
        }) // insert schedule
        .mockResolvedValueOnce({ rows: [{ id: 2 }] }) // partner lookup
        .mockResolvedValueOnce(undefined); // COMMIT

      await scheduleService.proposeSchedule(9, proposedTime, 1);

      const [, conflictStart, conflictEnd] = mockCheckConflicts.mock.calls[0];
      expect(conflictStart).toBe(proposedTime);
      expect(new Date(conflictEnd).toISOString()).toBe('2026-05-02T11:00:00.000Z');
    });

    test('NOTIF-01: proposal persists in-app notification and attempts immediate push for partner', async () => {
      const proposedTime = '2026-05-02T10:00:00.000Z';
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [{ duration_minutes: 60 }] }) // activity lookup
        .mockResolvedValueOnce({
          rows: [{ id: 900, activity_id: 9, proposed_by_user_id: 1, status: 'Pending' }],
        }) // insert schedule
        .mockResolvedValueOnce({ rows: [{ id: 2 }] }) // partner lookup
        .mockResolvedValueOnce(undefined); // COMMIT

      await scheduleService.proposeSchedule(9, proposedTime, 1);

      expect(mockCreateNotification).toHaveBeenCalledWith(
        2,
        expect.objectContaining({
          type: 'schedule_proposed',
          relatedActivityId: 9,
          relatedScheduleId: 900,
        })
      );
      expect(mockSendImmediatePush).toHaveBeenCalledWith(
        2,
        expect.objectContaining({
          type: 'schedule_proposed',
        })
      );
    });

    test('NOTIF-07 non-blocking push failure: proposal still succeeds when push transport rejects', async () => {
      const proposedTime = '2026-05-02T10:00:00.000Z';
      mockSendImmediatePush.mockRejectedValueOnce(new Error('push transport down'));
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({ rows: [{ duration_minutes: 60 }] }) // activity lookup
        .mockResolvedValueOnce({
          rows: [{ id: 901, activity_id: 9, proposed_by_user_id: 1, status: 'Pending' }],
        }) // insert schedule
        .mockResolvedValueOnce({ rows: [{ id: 2 }] }) // partner lookup
        .mockResolvedValueOnce(undefined); // COMMIT

      await expect(scheduleService.proposeSchedule(9, proposedTime, 1)).resolves.toEqual(
        expect.objectContaining({
          schedule: expect.objectContaining({ id: 901 }),
        })
      );
    });
  });

  describe('immediate schedule lifecycle notifications', () => {
    test('NOTIF-01/02: cancellation persists in-app notification and attempts immediate push for partner', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 88,
              activity_id: 9,
              proposed_by_user_id: 1,
              confirmed_by_user_id: 2,
              proposer_calendar_event_id: null,
              partner_calendar_event_id: null,
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [{ id: 88, status: 'Cancelled' }] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce(undefined); // COMMIT

      await scheduleService.cancelSchedule(88, 1);

      expect(mockCreateNotification).toHaveBeenCalledWith(
        2,
        expect.objectContaining({
          type: 'schedule_cancelled',
          relatedActivityId: 9,
          relatedScheduleId: 88,
        })
      );
      expect(mockSendImmediatePush).toHaveBeenCalledWith(
        2,
        expect.objectContaining({ type: 'schedule_cancelled' })
      );
    });

    test('NOTIF-07 non-blocking push failure: cancellation succeeds when push transport rejects', async () => {
      mockSendImmediatePush.mockRejectedValueOnce(new Error('push transport down'));
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 889,
              activity_id: 9,
              proposed_by_user_id: 1,
              confirmed_by_user_id: 2,
              proposer_calendar_event_id: null,
              partner_calendar_event_id: null,
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [{ id: 889, status: 'Cancelled' }] })
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce(undefined); // COMMIT

      await expect(scheduleService.cancelSchedule(889, 1)).resolves.toEqual(
        expect.objectContaining({ status: 'Cancelled' })
      );
    });
  });

  describe('autoCompleteSchedules', () => {
    test('uses end_time/proposed_time + grace query and returns completed payload', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 201,
              activity_id: 22,
              proposed_by_user_id: 1,
              confirmed_by_user_id: 2,
              proposer_calendar_event_id: null,
              partner_calendar_event_id: null,
              title: 'Sunset Walk',
            },
          ],
        }) // due query
        .mockResolvedValueOnce({ rows: [{ id: 201, status: 'Done' }] }) // schedule done
        .mockResolvedValueOnce({ rows: [{ id: 22, status: 'Done' }] }) // activity done
        .mockResolvedValueOnce({ rows: [{ id: 1, activity_id: 22 }] }) // completion log
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await scheduleService.autoCompleteSchedules();
      expect(result).toEqual(
        expect.objectContaining({
          count: 1,
          completed: expect.arrayContaining([
            expect.objectContaining({
              scheduleId: 201,
              activityId: 22,
              scheduleStatus: 'Done',
              activityStatus: 'Done',
            }),
          ]),
        })
      );
      expect(mockQuery.mock.calls[1][0]).toContain('COALESCE(sa.end_time, sa.proposed_time)');
      expect(mockQuery.mock.calls[1][0]).toContain("INTERVAL '15 minutes'");
    });

    test('updates synced event titles to "[title] - Done"', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 201,
              activity_id: 22,
              proposed_by_user_id: 1,
              confirmed_by_user_id: 2,
              proposer_calendar_event_id: 'evt-a',
              partner_calendar_event_id: 'evt-b',
              title: 'Sunset Walk',
            },
          ],
        }) // due query
        .mockResolvedValueOnce({ rows: [{ id: 201, activity_id: 22, status: 'Done' }] }) // schedule done
        .mockResolvedValueOnce({ rows: [{ id: 22, status: 'Done' }] }) // activity done
        .mockResolvedValueOnce({ rows: [{ id: 10, activity_id: 22, completed_at: '2026-05-02T10:00:00.000Z' }] }) // completion log
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await scheduleService.autoCompleteSchedules();
      expect(result.count).toBe(1);
      expect(mockUpdateCalendarEvent).toHaveBeenCalledTimes(2);
      expect(mockUpdateCalendarEvent).toHaveBeenCalledWith(1, 'evt-a', {
        summary: 'Sunset Walk - Done',
      });
      expect(mockUpdateCalendarEvent).toHaveBeenCalledWith(2, 'evt-b', {
        summary: 'Sunset Walk - Done',
      });
      expect(mockDeleteCalendarEvent).not.toHaveBeenCalled();
      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining("SET status = 'Done'"),
        [201]
      );
      const activityDoneUpdate = mockQuery.mock.calls.find(
        (call) =>
          typeof call[0] === 'string' &&
          call[0].includes('UPDATE activities') &&
          call[0].includes("SET status = 'Done'") &&
          Array.isArray(call[1]) &&
          call[1][0] === 22
      );
      expect(activityDoneUpdate).toBeDefined();
    });

    test('is idempotent across repeated runs for the same schedule (single completion_log effect)', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN #1
        .mockResolvedValueOnce({
          rows: [
            {
              id: 301,
              activity_id: 33,
              proposed_by_user_id: 1,
              confirmed_by_user_id: 2,
              proposer_calendar_event_id: null,
              partner_calendar_event_id: null,
              title: 'Park Day',
            },
          ],
        }) // due query #1
        .mockResolvedValueOnce({ rows: [{ id: 301, status: 'Done' }] }) // schedule done
        .mockResolvedValueOnce({ rows: [{ id: 33, status: 'Done' }] }) // activity done
        .mockResolvedValueOnce({ rows: [{ id: 99, activity_id: 33 }] }) // completion log
        .mockResolvedValueOnce(undefined) // COMMIT #1
        .mockResolvedValueOnce(undefined) // BEGIN #2
        .mockResolvedValueOnce({ rows: [] }) // due query #2
        .mockResolvedValueOnce(undefined); // COMMIT #2

      const first = await scheduleService.autoCompleteSchedules();
      const second = await scheduleService.autoCompleteSchedules();

      expect(first.count).toBe(1);
      expect(second.count).toBe(0);
      const completionInserts = mockQuery.mock.calls.filter((call) =>
        call[0].includes('INSERT INTO completion_log')
      );
      expect(completionInserts).toHaveLength(1);
    });

    test('completed payload includes ids and status metadata for realtime reconciliation', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 501,
              activity_id: 61,
              proposed_by_user_id: 1,
              confirmed_by_user_id: 2,
              proposer_calendar_event_id: null,
              partner_calendar_event_id: null,
              title: 'Board Games',
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [{ id: 501, activity_id: 61, status: 'Done' }] })
        .mockResolvedValueOnce({ rows: [{ id: 61, status: 'Done' }] })
        .mockResolvedValueOnce({ rows: [{ id: 77, activity_id: 61, completed_at: '2026-05-02T10:00:00.000Z' }] })
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await scheduleService.autoCompleteSchedules();
      expect(result).toEqual({
        count: 1,
        completed: [
          expect.objectContaining({
            scheduleId: 501,
            activityId: 61,
            scheduleStatus: 'Done',
            activityStatus: 'Done',
            source: 'auto',
          }),
        ],
      });
    });

    test('creates durable schedule_completed notifications for proposer and confirmer', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 601,
              activity_id: 71,
              proposed_by_user_id: 1,
              confirmed_by_user_id: 2,
              proposer_calendar_event_id: null,
              partner_calendar_event_id: null,
              title: 'Museum Date',
            },
          ],
        })
        .mockResolvedValueOnce({ rows: [{ id: 601, activity_id: 71, status: 'Done' }] })
        .mockResolvedValueOnce({ rows: [{ id: 71, status: 'Done' }] })
        .mockResolvedValueOnce({ rows: [{ id: 88, activity_id: 71, completed_at: '2026-05-02T10:00:00.000Z' }] })
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await scheduleService.autoCompleteSchedules();

      expect(result.completed[0].recipientUserIds).toEqual([1, 2]);
      expect(mockCreateNotification).toHaveBeenCalledTimes(2);
      expect(mockCreateNotification).toHaveBeenCalledWith(
        1,
        expect.objectContaining({
          type: 'schedule_completed',
          message: expect.stringContaining('Museum Date'),
          relatedActivityId: 71,
          relatedScheduleId: 601,
        })
      );
      expect(mockCreateNotification).toHaveBeenCalledWith(
        2,
        expect.objectContaining({
          type: 'schedule_completed',
          message: expect.stringContaining('Museum Date'),
          relatedActivityId: 71,
          relatedScheduleId: 601,
        })
      );
    });
  });

  describe('PATCH /:scheduleId/done', () => {
    test('returns Done for confirmed schedules at/after proposed_time', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 401,
              activity_id: 44,
              status: 'Confirmed',
              proposed_time: '2020-01-01T00:00:00.000Z',
              proposed_by_user_id: 1,
              confirmed_by_user_id: 2,
              proposer_calendar_event_id: null,
              partner_calendar_event_id: null,
              title: 'Lunch',
            },
          ],
        }) // select schedule
        .mockResolvedValueOnce({ rows: [{ id: 401, status: 'Done' }] }) // schedule update
        .mockResolvedValueOnce({ rows: [{ id: 44, status: 'Done' }] }) // activity update
        .mockResolvedValueOnce({ rows: [{ id: 200, activity_id: 44 }] }) // completion log
        .mockResolvedValueOnce(undefined); // COMMIT

      const result = await scheduleService.markScheduleDone(401, 1, new Date('2020-01-01T00:00:00.000Z'));
      expect(result).toEqual(
        expect.objectContaining({
          schedule: expect.objectContaining({ status: 'Done' }),
          activity: expect.objectContaining({ status: 'Done' }),
        })
      );
    });

    test('returns 400 before proposed_time', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 402,
              activity_id: 45,
              status: 'Confirmed',
              proposed_time: '2099-01-01T00:00:00.000Z',
            },
          ],
        }) // select schedule
        .mockResolvedValueOnce(undefined); // ROLLBACK

      await expect(
        scheduleService.markScheduleDone(402, 1, new Date('2020-01-01T00:00:00.000Z'))
      ).rejects.toMatchObject({ statusCode: 400 });
    });

    test('returns conflict for non-confirmed schedules', async () => {
      mockQuery
        .mockResolvedValueOnce(undefined) // BEGIN
        .mockResolvedValueOnce({
          rows: [
            {
              id: 403,
              activity_id: 46,
              status: 'Pending',
              proposed_time: '2020-01-01T00:00:00.000Z',
            },
          ],
        }) // select schedule
        .mockResolvedValueOnce(undefined); // ROLLBACK

      await expect(
        scheduleService.markScheduleDone(403, 1, new Date('2020-01-01T00:00:00.000Z'))
      ).rejects.toMatchObject({ statusCode: expect.any(Number) });
    });
  });

  describe('archive guard', () => {
    test('archive/unarchive does not call calendar mutation side effects', async () => {
      mockQuery
        .mockResolvedValueOnce({ rows: [{ id: 10, created_by_user_id: 1 }] }) // select archive
        .mockResolvedValueOnce({ rows: [{ id: 10, status: 'Archived' }] }) // update archive
        .mockResolvedValueOnce({ rows: [] }) // fetch tags
        .mockResolvedValueOnce({ rows: [{ id: 10, created_by_user_id: 1, status: 'Archived' }] }) // select unarchive
        .mockResolvedValueOnce({ rows: [{ id: 10, status: 'Done' }] }) // update unarchive
        .mockResolvedValueOnce({ rows: [] }); // fetch tags

      const activityService = await import('../src/services/activityService.js');
      await activityService.archiveActivity(10, 1);
      await activityService.unarchiveActivity(10, 1);

      expect(mockCreateCalendarEvent).not.toHaveBeenCalled();
      expect(mockDeleteCalendarEvent).not.toHaveBeenCalled();
      expect(mockUpdateCalendarEvent).not.toHaveBeenCalled();
    });
  });
});

describe('app cron auto-complete emission contract', () => {
  test('app emits scheduleAutoCompleted in cron source', async () => {
    const appSource = await fs.readFile(path.resolve(process.cwd(), 'src/app.js'), 'utf8');
    expect(appSource).toContain("io.emit('scheduleAutoCompleted', payload)");
    expect(appSource).toContain("io.emit('schedulesAutoCompleted', { count })");
  });
});
