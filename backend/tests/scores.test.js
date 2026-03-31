// backend/tests/scores.test.js
import { cleanDatabase, createTestUser, closePool } from './setup.js';
import { createActivity } from '../src/services/activityService.js';
import {
  scoreActivity,
  getActivityScores,
  getReadyToScoreActivities,
  getUserScore,
} from '../src/services/scoreService.js';

let user1, user2;

beforeAll(async () => {
  await cleanDatabase();
  user1 = await createTestUser('scorer1', '1111');
  user2 = await createTestUser('scorer2', '2222');
});

afterAll(async () => {
  await cleanDatabase();
  await closePool();
});

describe('scoreActivity', () => {
  it('scores an activity and returns the score record', async () => {
    const activity = await createActivity({ title: 'Score Test', effort_level: 'Low' }, user1.id);
    const result = await scoreActivity(activity.id, user2.id, 75);
    expect(result.scoreRecord.score).toBe(75);
    expect(result.bothScored).toBe(false);
  });

  it('transitions to ReadyForSchedule when both users score', async () => {
    const activity = await createActivity({ title: 'Both Score', effort_level: 'Medium' }, user1.id);
    await scoreActivity(activity.id, user1.id, 60);
    const result = await scoreActivity(activity.id, user2.id, 80);
    expect(result.bothScored).toBe(true);
    expect(result.activity.status).toBe('ReadyForSchedule');
  });

  it('rejects invalid scores', async () => {
    const activity = await createActivity({ title: 'Bad Score', effort_level: 'Low' }, user1.id);
    await expect(scoreActivity(activity.id, user1.id, 0)).rejects.toThrow('Score must be');
    await expect(scoreActivity(activity.id, user1.id, 101)).rejects.toThrow('Score must be');
  });
});

describe('getActivityScores', () => {
  it('hides other user score until both have scored', async () => {
    const activity = await createActivity({ title: 'Hidden Score', effort_level: 'Low' }, user1.id);
    await scoreActivity(activity.id, user1.id, 50);

    const result = await getActivityScores(activity.id, user2.id);
    expect(result.bothScored).toBe(false);
    expect(result.scores.length).toBe(0); // user2 hasn't scored, sees nothing
  });

  it('shows both scores and average after both scored', async () => {
    const activity = await createActivity({ title: 'Both Visible', effort_level: 'Low' }, user1.id);
    await scoreActivity(activity.id, user1.id, 40);
    await scoreActivity(activity.id, user2.id, 80);

    const result = await getActivityScores(activity.id, user1.id);
    expect(result.bothScored).toBe(true);
    expect(result.scores.length).toBe(2);
    expect(result.average).toBe(60);
  });
});

describe('getReadyToScoreActivities', () => {
  it('returns activities user has not scored', async () => {
    const activity = await createActivity({ title: 'Unscoredish', effort_level: 'Low' }, user1.id);
    const ready = await getReadyToScoreActivities(user2.id);
    expect(ready.find((a) => a.id === activity.id)).toBeDefined();
  });

  it('excludes activities user has already scored', async () => {
    const activity = await createActivity({ title: 'Already Scored', effort_level: 'Low' }, user1.id);
    await scoreActivity(activity.id, user2.id, 50);
    const ready = await getReadyToScoreActivities(user2.id);
    expect(ready.find((a) => a.id === activity.id)).toBeUndefined();
  });
});

describe('getUserScore', () => {
  it('returns null if user has not scored', async () => {
    const activity = await createActivity({ title: 'No Score', effort_level: 'Low' }, user1.id);
    const score = await getUserScore(activity.id, user2.id);
    expect(score).toBeNull();
  });

  it('returns the score record if user has scored', async () => {
    const activity = await createActivity({ title: 'Has Score', effort_level: 'Low' }, user1.id);
    await scoreActivity(activity.id, user1.id, 88);
    const score = await getUserScore(activity.id, user1.id);
    expect(score.score).toBe(88);
  });
});
