import request from 'supertest';
import app from '../src/app.js';
import { cleanDatabase, createTestUser, closePool } from './setup.js';
import { createActivity } from '../src/services/activityService.js';

describe('deletion request cancellation', () => {
  let owner;
  let requester;
  let activity;

  beforeAll(async () => {
    await cleanDatabase();
    owner = await createTestUser('owner-del', '1111');
    requester = await createTestUser('requester-del', '2222');
    activity = await createActivity(
      { title: 'Delete Candidate', effort_level: 'Low', location_type: 'Home', privacy: 'Shared' },
      owner.id
    );
  });

  afterAll(async () => {
    await cleanDatabase();
    await closePool();
  });

  test('requester can cancel their pending deletion request', async () => {
    const createRes = await request(app)
      .post(`/deletion-requests/activity/${activity.id}`)
      .set('Authorization', `Bearer ${requester.token}`)
      .send({ reason: 'Changed mind' });
    expect(createRes.status).toBe(201);

    const cancelRes = await request(app)
      .patch(`/deletion-requests/${createRes.body.id}/cancel`)
      .set('Authorization', `Bearer ${requester.token}`);

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.status).toBe('cancelled');
  });
});
