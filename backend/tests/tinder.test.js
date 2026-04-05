// backend/tests/tinder.test.js
import { cleanDatabase, createTestUser, closePool } from './setup.js';
import { createActivity } from '../src/services/activityService.js';
import {
  createSession,
  joinSession,
  castVote,
  getSession,
  completeSession,
  getActiveSession,
} from '../src/services/tinderService.js';

let user1, user2;

beforeAll(async () => {
  await cleanDatabase();
  user1 = await createTestUser('tinder1', '1111');
  user2 = await createTestUser('tinder2', '2222');

  // Create some activities to populate sessions
  await createActivity({ title: 'Hiking', effort_level: 'High', location_type: 'Outdoor' }, user1.id);
  await createActivity({ title: 'Movie Night', effort_level: 'Low', location_type: 'Home' }, user1.id);
  await createActivity({ title: 'Cooking', effort_level: 'Medium', location_type: 'Home' }, user1.id);
  await createActivity({ title: 'Park Walk', effort_level: 'Low', location_type: 'Outdoor' }, user1.id);
});

afterAll(async () => {
  await cleanDatabase();
  await closePool();
});

describe('createSession', () => {
  it('creates a session with Waiting status and populates activities', async () => {
    const session = await createSession(user1.id, {});
    expect(session.status).toBe('Waiting');
    expect(session.activities.length).toBeGreaterThan(0);
    expect(session.activities.length).toBeLessThanOrEqual(20);
  });

  it('filters activities by effort_level', async () => {
    const session = await createSession(user1.id, { effort_level: 'Low' });
    expect(session.activities.every((a) => a.effort_level === 'Low')).toBe(true);
  });

});

describe('joinSession', () => {
  it('sets session status to Active', async () => {
    const session = await createSession(user1.id, {});
    const joined = await joinSession(session.id, user2.id);
    expect(joined.status).toBe('Active');
  });

  it('rejects joining a non-Waiting session', async () => {
    const session = await createSession(user1.id, {});
    await joinSession(session.id, user2.id); // now Active
    await expect(joinSession(session.id, user2.id)).rejects.toThrow('no longer available');
  });
});

describe('castVote', () => {
  it('records a vote for the session creator as user1_vote', async () => {
    const session = await createSession(user1.id, {});
    await joinSession(session.id, user2.id);
    const activityId = session.activities[0].id;

    const result = await castVote(session.id, activityId, user1.id, 'yes');
    expect(result.vote.user1_vote).toBe('yes');
  });

  it('records a vote for the joiner as user2_vote', async () => {
    const session = await createSession(user1.id, {});
    await joinSession(session.id, user2.id);
    const activityId = session.activities[0].id;

    const result = await castVote(session.id, activityId, user2.id, 'no');
    expect(result.vote.user2_vote).toBe('no');
  });

  it('advances activity with OR logic (either yes)', async () => {
    const session = await createSession(user1.id, {});
    await joinSession(session.id, user2.id);
    const activityId = session.activities[0].id;

    await castVote(session.id, activityId, user1.id, 'no');
    const result = await castVote(session.id, activityId, user2.id, 'yes');
    expect(result.advanced).toBe(true);
  });
});

describe('getSession', () => {
  it('returns session with activities', async () => {
    const created = await createSession(user1.id, {});
    const session = await getSession(created.id);
    expect(session.id).toBe(created.id);
    expect(session.activities.length).toBeGreaterThan(0);
  });
});

describe('completeSession', () => {
  it('sets session status to Complete', async () => {
    const session = await createSession(user1.id, {});
    await joinSession(session.id, user2.id);

    // Vote yes on first activity
    if (session.activities.length > 0) {
      await castVote(session.id, session.activities[0].id, user1.id, 'yes');
    }

    const completed = await completeSession(session.id);
    expect(completed.status).toBe('Complete');
  });
});

describe('getActiveSession', () => {
  it('returns null when no active sessions', async () => {
    await cleanDatabase();
    user1 = await createTestUser('tinder1b', '1111');
    user2 = await createTestUser('tinder2b', '2222');
    const result = await getActiveSession();
    expect(result).toBeNull();
  });

  it('returns a waiting session', async () => {
    await createActivity({ title: 'Test', effort_level: 'Low' }, user1.id);
    await createSession(user1.id, {});
    const result = await getActiveSession();
    expect(result).not.toBeNull();
    expect(result.status).toBe('Waiting');
  });
});
