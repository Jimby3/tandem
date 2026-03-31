// backend/tests/activities.test.js
import { cleanDatabase, createTestUser, pool, closePool } from './setup.js';
import {
  createActivity,
  getAllActivities,
  updateActivity,
  deleteActivity,
  archiveActivity,
} from '../src/services/activityService.js';

let user1, user2;

beforeAll(async () => {
  await cleanDatabase();
  user1 = await createTestUser('alice', '1111');
  user2 = await createTestUser('bob', '2222');
});

afterAll(async () => {
  await cleanDatabase();
  await closePool();
});

describe('createActivity', () => {
  it('creates an activity with required fields and sets status to ReadyForScoring', async () => {
    const activity = await createActivity(
      { title: 'Dinner', effort_level: 'Low' },
      user1.id
    );
    expect(activity.id).toBeDefined();
    expect(activity.title).toBe('Dinner');
    expect(activity.effort_level).toBe('Low');
    expect(activity.status).toBe('ReadyForScoring');
    expect(activity.created_by_user_id).toBe(user1.id);
  });

  it('creates an activity with tags', async () => {
    const activity = await createActivity(
      { title: 'Hiking', effort_level: 'High', tags: ['Adventure', 'Exercise'] },
      user1.id
    );
    expect(activity.tags).toContain('Adventure');
    expect(activity.tags).toContain('Exercise');
  });

  it('sets privacy to Shared by default', async () => {
    const activity = await createActivity(
      { title: 'Default Privacy', effort_level: 'Medium' },
      user1.id
    );
    expect(activity.privacy).toBe('Shared');
  });
});

describe('getAllActivities', () => {
  it('returns shared activities to any user', async () => {
    const activities = await getAllActivities(user2.id);
    expect(activities.length).toBeGreaterThan(0);
  });

  it('hides private activities from other users', async () => {
    await createActivity(
      { title: 'Secret', effort_level: 'Low', privacy: 'Private' },
      user1.id
    );
    const activities = await getAllActivities(user2.id);
    expect(activities.find((a) => a.title === 'Secret')).toBeUndefined();
  });

  it('shows private activities to their creator', async () => {
    const activities = await getAllActivities(user1.id);
    expect(activities.find((a) => a.title === 'Secret')).toBeDefined();
  });

  it('filters by effort_level', async () => {
    const activities = await getAllActivities(user1.id, { effort_level: 'High' });
    expect(activities.every((a) => a.effort_level === 'High')).toBe(true);
  });
});

describe('updateActivity', () => {
  it('updates an activity title', async () => {
    const activity = await createActivity(
      { title: 'Old Name', effort_level: 'Low' },
      user1.id
    );
    const updated = await updateActivity(activity.id, { title: 'New Name' }, user1.id);
    expect(updated.title).toBe('New Name');
  });

  it('prevents editing private activities by non-creator', async () => {
    const activity = await createActivity(
      { title: 'Private Edit', effort_level: 'Low', privacy: 'Private' },
      user1.id
    );
    await expect(updateActivity(activity.id, { title: 'Hacked' }, user2.id)).rejects.toThrow('Only the creator');
  });
});

describe('deleteActivity', () => {
  it('prevents non-creator from deleting', async () => {
    const activity = await createActivity(
      { title: 'DeleteTest', effort_level: 'Low' },
      user1.id
    );
    await expect(deleteActivity(activity.id, user2.id)).rejects.toThrow('Only the creator');
  });

  it('allows creator to delete', async () => {
    const activity = await createActivity(
      { title: 'ToDelete', effort_level: 'Low' },
      user1.id
    );
    await deleteActivity(activity.id, user1.id);
    const result = await pool.query('SELECT id FROM activities WHERE id = $1', [activity.id]);
    expect(result.rows.length).toBe(0);
  });
});

describe('archiveActivity', () => {
  it('archives an activity', async () => {
    const activity = await createActivity(
      { title: 'ToArchive', effort_level: 'Low' },
      user1.id
    );
    const archived = await archiveActivity(activity.id, user1.id);
    expect(archived.status).toBe('Archived');
  });
});
