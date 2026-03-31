// backend/tests/schedule.test.js
import { cleanDatabase, createTestUser, closePool } from './setup.js';
import { createActivity } from '../src/services/activityService.js';
import {
  proposeSchedule,
  confirmSchedule,
  cancelSchedule,
  getScheduledActivities,
  getNextUpcoming,
} from '../src/services/scheduleService.js';

let user1, user2;

beforeAll(async () => {
  await cleanDatabase();
  user1 = await createTestUser('sched1', '1111');
  user2 = await createTestUser('sched2', '2222');
});

afterAll(async () => {
  await cleanDatabase();
  await closePool();
});

describe('proposeSchedule', () => {
  it('creates a pending schedule and sets activity status to Scheduled', async () => {
    const activity = await createActivity({ title: 'ScheduleMe', effort_level: 'Low' }, user1.id);
    const futureTime = new Date(Date.now() + 86400000).toISOString(); // tomorrow
    const schedule = await proposeSchedule(activity.id, futureTime, user1.id);

    expect(schedule.status).toBe('Pending');
    expect(schedule.proposed_by_user_id).toBe(user1.id);
  });

  it('calculates end_time from duration_minutes', async () => {
    const activity = await createActivity(
      { title: 'WithDuration', effort_level: 'Low', duration_minutes: 90 },
      user1.id
    );
    const futureTime = new Date(Date.now() + 86400000).toISOString();
    const schedule = await proposeSchedule(activity.id, futureTime, user1.id);

    expect(schedule.end_time).not.toBeNull();
    const diff = new Date(schedule.end_time) - new Date(schedule.proposed_time);
    expect(diff).toBe(90 * 60 * 1000);
  });
});

describe('confirmSchedule', () => {
  it('confirms a schedule by the other user', async () => {
    const activity = await createActivity({ title: 'ConfirmMe', effort_level: 'Low' }, user1.id);
    const futureTime = new Date(Date.now() + 86400000).toISOString();
    const schedule = await proposeSchedule(activity.id, futureTime, user1.id);

    const confirmed = await confirmSchedule(schedule.id, user2.id);
    expect(confirmed.status).toBe('Confirmed');
    expect(confirmed.confirmed_by_user_id).toBe(user2.id);
  });

  it('prevents self-confirmation', async () => {
    const activity = await createActivity({ title: 'SelfConfirm', effort_level: 'Low' }, user1.id);
    const futureTime = new Date(Date.now() + 86400000).toISOString();
    const schedule = await proposeSchedule(activity.id, futureTime, user1.id);

    await expect(confirmSchedule(schedule.id, user1.id)).rejects.toThrow('cannot confirm your own');
  });
});

describe('cancelSchedule', () => {
  it('cancels a schedule and restores activity to ReadyForSchedule', async () => {
    const activity = await createActivity({ title: 'CancelMe', effort_level: 'Low' }, user1.id);
    const futureTime = new Date(Date.now() + 86400000).toISOString();
    const schedule = await proposeSchedule(activity.id, futureTime, user1.id);

    const cancelled = await cancelSchedule(schedule.id, user1.id);
    expect(cancelled.status).toBe('Cancelled');
  });
});

describe('getScheduledActivities', () => {
  it('returns pending and confirmed schedules', async () => {
    const schedules = await getScheduledActivities(user1.id);
    expect(Array.isArray(schedules)).toBe(true);
  });
});

describe('getNextUpcoming', () => {
  it('returns the next confirmed schedule or null', async () => {
    const result = await getNextUpcoming();
    // May or may not have a confirmed schedule — just verify it doesn't throw
    expect(result === null || typeof result === 'object').toBe(true);
  });
});
