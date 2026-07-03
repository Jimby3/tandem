import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
getActivities: vi.fn(),
createActivity: vi.fn(),
getActivity: vi.fn(),
	updateActivity: vi.fn(),
	deleteActivity: vi.fn(),
	advanceStatus: vi.fn(),
	unarchiveActivity: vi.fn(),
	submitScore: vi.fn(),
	getScoresForActivity: vi.fn(),
	getActivitiesAwaitingMyScore: vi.fn(),
emit: vi.fn()
}));

vi.mock('$lib/server/services/activities.js', () => ({
getActivities: mocks.getActivities,
createActivity: mocks.createActivity,
	getActivity: mocks.getActivity,
	updateActivity: mocks.updateActivity,
	deleteActivity: mocks.deleteActivity,
	advanceStatus: mocks.advanceStatus,
	unarchiveActivity: mocks.unarchiveActivity
}));

vi.mock('$lib/server/services/scores.js', () => ({
submitScore: mocks.submitScore,
getScoresForActivity: mocks.getScoresForActivity,
getActivitiesAwaitingMyScore: mocks.getActivitiesAwaitingMyScore
}));

vi.mock('$lib/server/socket.js', () => ({
emit: mocks.emit
}));

const { GET: getActivitiesRoute, POST: postActivitiesRoute } = await import(
'../../../routes/api/activities/+server.js'
);
const { GET: getActivityRoute, PATCH: patchActivityRoute, DELETE: deleteActivityRoute, POST: postActivityRoute } =
await import('../../../routes/api/activities/[id]/+server.js');
const { DELETE: unarchiveActivityRoute } = await import(
	'../../../routes/api/activities/[id]/archive/+server.js'
);
const { GET: getScoreRoute, POST: postScoreRoute } = await import(
'../../../routes/api/activities/[id]/score/+server.js'
);
const { GET: getScoringQueueRoute } = await import('../../../routes/api/activities/scoring/+server.js');

beforeEach(() => {
Object.values(mocks).forEach((mock) => mock.mockReset());
});

describe('activities routes', () => {
it('GET /api/activities returns unauthorized when user is missing', async () => {
const response = await getActivitiesRoute({
locals: { user: null },
url: new URL('http://localhost/api/activities')
} as never);

expect(response.status).toBe(401);
await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
});

it('GET /api/activities maps alias filters to ActivityFilters and returns activities', async () => {
mocks.getActivities.mockResolvedValue([{ id: 1, title: 'Hike' }]);

const response = await getActivitiesRoute({
locals: { user: { id: 7, username: 'alice' } },
url: new URL('http://localhost/api/activities?effort=high&location=home&status=ready&tag=fun')
} as never);

expect(response.status).toBe(200);
expect(mocks.getActivities).toHaveBeenCalledWith({
effort_level: 'high',
location_type: 'home',
status: 'ready',
tags: ['fun']
});
await expect(response.json()).resolves.toEqual({ activities: [{ id: 1, title: 'Hike' }] });
});

it('GET /api/activities passes multiple tag params as tags array', async () => {
mocks.getActivities.mockResolvedValue([]);

const response = await getActivitiesRoute({
locals: { user: { id: 7, username: 'alice' } },
url: new URL('http://localhost/api/activities?tag=food&tag=outdoor')
} as never);

expect(response.status).toBe(200);
expect(mocks.getActivities).toHaveBeenCalledWith(
expect.objectContaining({ tags: ['food', 'outdoor'] })
);
});

it('GET /api/activities returns 400 for invalid query filters', async () => {
const response = await getActivitiesRoute({
locals: { user: { id: 7, username: 'alice' } },
url: new URL('http://localhost/api/activities?effort_level=extreme')
} as never);

expect(response.status).toBe(400);
await expect(response.json()).resolves.toEqual({ error: 'Invalid query parameters' });
});

	it('POST /api/activities creates an activity and emits activityCreated', async () => {
		mocks.createActivity.mockResolvedValue({ id: 9, title: 'Cook' });

const response = await postActivitiesRoute({
locals: { user: { id: 11, username: 'bob' } },
request: new Request('http://localhost/api/activities', {
method: 'POST',
				body: JSON.stringify({
					title: 'Cook',
					effort_level: 'medium',
					location_type: 'home',
					status: 'ready',
					is_repeatable: false
				})
			})
		} as never);

expect(response.status).toBe(201);
expect(mocks.createActivity).toHaveBeenCalledWith(
expect.objectContaining({ title: 'Cook', created_by: 11 })
);
		const [[createPayload]] = mocks.createActivity.mock.calls as [[Record<string, unknown>]];
		expect(createPayload).not.toHaveProperty('status');
		expect(createPayload).toEqual(expect.objectContaining({ is_repeatable: false }));
expect(mocks.emit).toHaveBeenCalledWith('activityCreated', { activity: { id: 9, title: 'Cook' } });
await expect(response.json()).resolves.toEqual({ activity: { id: 9, title: 'Cook' } });
});

it('GET /api/activities/[id] returns 400 for invalid id', async () => {
const response = await getActivityRoute({
locals: { user: { id: 7, username: 'alice' } },
params: { id: 'abc' }
} as never);

expect(response.status).toBe(400);
await expect(response.json()).resolves.toEqual({ error: 'Invalid activity id' });
});

	it('PATCH /api/activities/[id] updates an activity and emits activityUpdated', async () => {
		mocks.updateActivity.mockResolvedValue({ id: 2, title: 'Updated' });

const response = await patchActivityRoute({
locals: { user: { id: 7, username: 'alice' } },
params: { id: '2' },
			request: new Request('http://localhost/api/activities/2', {
				method: 'PATCH',
				body: JSON.stringify({ title: 'Updated', status: 'archived', is_repeatable: false })
			})
		} as never);

expect(response.status).toBe(200);
		expect(mocks.updateActivity).toHaveBeenCalledWith(2, { title: 'Updated', is_repeatable: false });
expect(mocks.emit).toHaveBeenCalledWith('activityUpdated', { activity: { id: 2, title: 'Updated' } });
await expect(response.json()).resolves.toEqual({ activity: { id: 2, title: 'Updated' } });
});

it('POST /api/activities/[id] advances status and emits activityUpdated', async () => {
mocks.advanceStatus.mockResolvedValue({ id: 5, status: 'ready' });

const response = await postActivityRoute({
locals: { user: { id: 7, username: 'alice' } },
params: { id: '5' }
} as never);

expect(response.status).toBe(200);
expect(mocks.advanceStatus).toHaveBeenCalledWith(5);
expect(mocks.emit).toHaveBeenCalledWith('activityUpdated', { activity: { id: 5, status: 'ready' } });
await expect(response.json()).resolves.toEqual({ activity: { id: 5, status: 'ready' } });
});

it('DELETE /api/activities/[id] returns 404 when missing', async () => {
mocks.deleteActivity.mockResolvedValue(false);

const response = await deleteActivityRoute({
locals: { user: { id: 7, username: 'alice' } },
params: { id: '8' }
} as never);

expect(response.status).toBe(404);
await expect(response.json()).resolves.toEqual({ error: 'Activity not found' });
});

it('DELETE /api/activities/[id]/archive unarchives and emits activityUpdated', async () => {
mocks.unarchiveActivity.mockResolvedValue({ id: 3, status: 'done', archived_at: null });

const response = await unarchiveActivityRoute({
locals: { user: { id: 7, username: 'alice' } },
params: { id: '3' }
} as never);

expect(response.status).toBe(200);
expect(mocks.unarchiveActivity).toHaveBeenCalledWith(3);
expect(mocks.emit).toHaveBeenCalledWith('activityUpdated', {
activity: { id: 3, status: 'done', archived_at: null }
});
await expect(response.json()).resolves.toEqual({
activity: { id: 3, status: 'done', archived_at: null }
});
});

it('DELETE /api/activities/[id]/archive returns 404 when activity is missing', async () => {
mocks.unarchiveActivity.mockResolvedValue(null);

const response = await unarchiveActivityRoute({
locals: { user: { id: 7, username: 'alice' } },
params: { id: '999' }
} as never);

expect(response.status).toBe(404);
await expect(response.json()).resolves.toEqual({ error: 'Activity not found' });
});
});

describe('activity score route', () => {
it('POST /api/activities/[id]/score returns unauthorized when user is missing', async () => {
const response = await postScoreRoute({
locals: { user: null },
params: { id: '3' },
request: new Request('http://localhost/api/activities/3/score', {
method: 'POST',
body: JSON.stringify({ score: 6 })
})
} as never);

expect(response.status).toBe(401);
await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
});

it('POST /api/activities/[id]/score returns 400 for invalid score payload', async () => {
const response = await postScoreRoute({
locals: { user: { id: 1, username: 'alice' } },
params: { id: '3' },
request: new Request('http://localhost/api/activities/3/score', {
method: 'POST',
body: JSON.stringify({ score: 99 })
})
} as never);

expect(response.status).toBe(400);
await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
});

it('POST /api/activities/[id]/score submits score and emits scoreCast', async () => {
mocks.submitScore.mockResolvedValue({ id: 4, activity_id: 3, user_id: 1, score: 8 });

const response = await postScoreRoute({
locals: { user: { id: 1, username: 'alice' } },
params: { id: '3' },
request: new Request('http://localhost/api/activities/3/score', {
method: 'POST',
body: JSON.stringify({ score: 8 })
})
} as never);

expect(response.status).toBe(200);
expect(mocks.submitScore).toHaveBeenCalledWith(3, 1, 8);
expect(mocks.emit).toHaveBeenCalledWith('scoreCast', {
activityId: 3,
userId: 1,
score: 8
});
await expect(response.json()).resolves.toEqual({ score: { id: 4, activity_id: 3, user_id: 1, score: 8 } });
});

	it('POST /api/activities/[id]/score returns 404 when activity does not exist', async () => {
		const fkError = Object.assign(new Error('insert or update on table "scores" violates foreign key constraint'), {
			code: '23503',
			constraint: 'scores_activity_id_fkey'
		});
		mocks.submitScore.mockRejectedValue(fkError);

		const response = await postScoreRoute({
			locals: { user: { id: 1, username: 'alice' } },
			params: { id: '999' },
			request: new Request('http://localhost/api/activities/999/score', {
				method: 'POST',
				body: JSON.stringify({ score: 8 })
			})
		} as never);

		expect(response.status).toBe(404);
		await expect(response.json()).resolves.toEqual({ error: 'Activity not found' });
	});

	it('POST /api/activities/[id]/score does not mislabel non-activity FK errors', async () => {
		const fkError = Object.assign(new Error('user foreign key violation'), {
			code: '23503',
			constraint: 'scores_user_id_fkey'
		});
		mocks.submitScore.mockRejectedValue(fkError);

		await expect(
			postScoreRoute({
				locals: { user: { id: 1, username: 'alice' } },
				params: { id: '3' },
				request: new Request('http://localhost/api/activities/3/score', {
					method: 'POST',
					body: JSON.stringify({ score: 8 })
				})
			} as never)
		).rejects.toBe(fkError);
	});

it('GET /api/activities/[id]/score returns scores', async () => {
mocks.getScoresForActivity.mockResolvedValue([{ id: 1, score: 7 }]);

const response = await getScoreRoute({
locals: { user: { id: 1, username: 'alice' } },
params: { id: '3' }
} as never);

expect(response.status).toBe(200);
expect(mocks.getScoresForActivity).toHaveBeenCalledWith(3);
await expect(response.json()).resolves.toEqual({ scores: [{ id: 1, score: 7 }] });
});

	it('GET /api/activities/scoring returns unauthorized when user is missing', async () => {
		const response = await getScoringQueueRoute({
			locals: { user: null }
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('GET /api/activities/scoring returns activities awaiting my score', async () => {
		mocks.getActivitiesAwaitingMyScore.mockResolvedValue([{ id: 3, title: 'Awaiting score' }]);

		const response = await getScoringQueueRoute({
			locals: { user: { id: 1, username: 'alice' } }
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.getActivitiesAwaitingMyScore).toHaveBeenCalledWith(1);
		await expect(response.json()).resolves.toEqual([{ id: 3, title: 'Awaiting score' }]);
	});
});
