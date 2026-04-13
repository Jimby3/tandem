import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;
const TEST_PREFIX = `test-deletion-requests-service-${Date.now()}`;
const allowDestructiveDbTests = process.env.ALLOW_DESTRUCTIVE_DB_TESTS === 'true';

function isTestLikeDatabaseName(name: string) {
return /^(?:test(?:[-_.].*)?|.*[-_.]test(?:[-_.].*)?)$/i.test(name);
}

function assertSafeDestructiveDbTarget(urlString: string) {
const url = new URL(urlString);
const hostname = url.hostname.toLowerCase();
const databaseName = decodeURIComponent(url.pathname.replace(/^\/+/, '')).toLowerCase();
const safeHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

if (!safeHosts.has(hostname)) {
throw new Error(`Unsafe DATABASE_URL host for destructive tests: ${url.hostname}`);
}

if (databaseName === 'tandem' && !allowDestructiveDbTests) {
throw new Error('Unsafe DATABASE_URL database for destructive tests: tandem requires ALLOW_DESTRUCTIVE_DB_TESTS=true');
}

if (databaseName !== 'tandem' && !isTestLikeDatabaseName(databaseName)) {
throw new Error(`Unsafe DATABASE_URL database for destructive tests: ${databaseName}`);
}
}

if (!databaseUrl) {
describe.skip('deletion requests service', () => {
it('skips cleanly when DATABASE_URL is missing', () => {});
});
} else {
const [{ query }, { runMigrations }, activitiesService, deletionRequestsService] = await Promise.all([
import('$lib/server/db/pool.js'),
import('$lib/server/db/migrate.js'),
import('./activities.js'),
import('./deletionRequests.js')
]);

const { createActivity, getActivity } = activitiesService;
	const {
		createDeletionRequest,
		getPendingDeletionRequests,
		getDeletionRequestsForApproval,
		getMyDeletionRequests,
		resolveDeletionRequest
	} = deletionRequestsService;
const safeDatabaseUrl = databaseUrl;

async function createUser(username: string) {
const result = await query<{ id: number | string }>(
`INSERT INTO users (username, pin_hash)
 VALUES ($1, 'hash')
 RETURNING id`,
[username]
);
const row = result.rows[0];
if (!row) {
throw new Error('Failed to create test user');
}

return Number(row.id);
}

	async function createTestActivity(title: string, createdBy: number) {
		return createActivity({
			title,
effort_level: 'medium',
location_type: 'home',
created_by: createdBy
		});
	}

	function parseId(value: number | string) {
		return Number(value);
	}

async function cleanupTestData() {
assertSafeDestructiveDbTarget(safeDatabaseUrl);
await query('DELETE FROM activities WHERE title LIKE $1', [`${TEST_PREFIX}%`]);
await query('DELETE FROM users WHERE username LIKE $1', [`${TEST_PREFIX}%`]);
}

beforeAll(async () => {
await runMigrations();
await cleanupTestData();
});

afterEach(async () => {
await cleanupTestData();
});

describe('deletion requests service', () => {
it('createDeletionRequest creates a pending request', async () => {
const requesterId = await createUser(`${TEST_PREFIX}-requester-create`);
const activity = await createTestActivity(`${TEST_PREFIX}-activity-create`, requesterId);

const request = await createDeletionRequest({ activityId: activity.id, requestedBy: requesterId });

expect(request).toMatchObject({
activity_id: activity.id,
requested_by: requesterId,
status: 'pending'
});

const persisted = await query<{ activity_id: number | string; requested_by_user_id: number | string; status: string }>(
`SELECT activity_id, requested_by_user_id, status
 FROM deletion_requests
 WHERE id = $1`,
[request.id]
);

		expect(persisted.rows[0]).toBeDefined();
		expect(parseId(persisted.rows[0].activity_id)).toBe(activity.id);
		expect(parseId(persisted.rows[0].requested_by_user_id)).toBe(requesterId);
		expect(persisted.rows[0].status).toBe('pending');
	});

it('createDeletionRequest maps pending index conflicts to duplicate-pending domain error', async () => {
const requesterId = await createUser(`${TEST_PREFIX}-requester-dup`);
const activity = await createTestActivity(`${TEST_PREFIX}-activity-dup`, requesterId);

await createDeletionRequest({ activityId: activity.id, requestedBy: requesterId });

await expect(createDeletionRequest({ activityId: activity.id, requestedBy: requesterId })).rejects.toThrow(
'Pending deletion request already exists for this activity'
);
});

		it('createDeletionRequest is concurrency-safe and keeps duplicate error semantics', async () => {
			const firstRequesterId = await createUser(`${TEST_PREFIX}-requester-race-1`);
			const secondRequesterId = await createUser(`${TEST_PREFIX}-requester-race-2`);
			const activity = await createTestActivity(`${TEST_PREFIX}-activity-race`, firstRequesterId);

			const [firstResult, secondResult] = await Promise.allSettled([
				createDeletionRequest({ activityId: activity.id, requestedBy: firstRequesterId }),
				createDeletionRequest({ activityId: activity.id, requestedBy: secondRequesterId })
			]);

			const fulfilled = [firstResult, secondResult].filter((result) => result.status === 'fulfilled');
			const rejected = [firstResult, secondResult].filter((result) => result.status === 'rejected');
			expect(fulfilled).toHaveLength(1);
			expect(rejected).toHaveLength(1);
			expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(Error);
			expect((rejected[0] as PromiseRejectedResult).reason.message).toBe(
				'Pending deletion request already exists for this activity'
			);

			const pendingCountResult = await query<{ count: number }>(
				`SELECT COUNT(*)::int AS count
				 FROM deletion_requests
				 WHERE activity_id = $1
					AND status = 'pending'`,
				[activity.id]
			);
			expect(pendingCountResult.rows[0]?.count).toBe(1);
		});

	it('getPendingDeletionRequests returns pending requests including activity title', async () => {
const requesterId = await createUser(`${TEST_PREFIX}-requester-list`);
const reviewerId = await createUser(`${TEST_PREFIX}-reviewer-list`);
const pendingActivity = await createTestActivity(`${TEST_PREFIX}-activity-pending`, requesterId);
const rejectedActivity = await createTestActivity(`${TEST_PREFIX}-activity-rejected`, requesterId);

await createDeletionRequest({ activityId: pendingActivity.id, requestedBy: requesterId });
const rejectedRequest = await createDeletionRequest({
activityId: rejectedActivity.id,
requestedBy: requesterId
});
await resolveDeletionRequest({ requestId: rejectedRequest.id, status: 'rejected', resolvedBy: reviewerId });

const pendingRequests = await getPendingDeletionRequests();
expect(pendingRequests).toHaveLength(1);
	expect(pendingRequests[0]).toMatchObject({
activity_id: pendingActivity.id,
activity_title: `${TEST_PREFIX}-activity-pending`,
requested_by: requesterId,
status: 'pending'
});
});

		it('getDeletionRequestsForApproval and getMyDeletionRequests split pending queues by requester', async () => {
			const aliceId = await createUser(`${TEST_PREFIX}-queue-alice`);
			const bobId = await createUser(`${TEST_PREFIX}-queue-bob`);
			const aliceOlderActivity = await createTestActivity(`${TEST_PREFIX}-queue-alice-activity-older`, aliceId);
			const aliceNewerActivity = await createTestActivity(`${TEST_PREFIX}-queue-alice-activity-newer`, aliceId);
			const bobOlderActivity = await createTestActivity(`${TEST_PREFIX}-queue-bob-activity-older`, bobId);
			const bobNewerActivity = await createTestActivity(`${TEST_PREFIX}-queue-bob-activity-newer`, bobId);
			const rejectedActivity = await createTestActivity(`${TEST_PREFIX}-queue-rejected-activity`, aliceId);

			await createDeletionRequest({ activityId: aliceOlderActivity.id, requestedBy: aliceId });
			await createDeletionRequest({ activityId: aliceNewerActivity.id, requestedBy: aliceId });
			await createDeletionRequest({ activityId: bobOlderActivity.id, requestedBy: bobId });
			await createDeletionRequest({ activityId: bobNewerActivity.id, requestedBy: bobId });
			const rejectedRequest = await createDeletionRequest({
				activityId: rejectedActivity.id,
				requestedBy: aliceId
			});
			await resolveDeletionRequest({ requestId: rejectedRequest.id, status: 'rejected', resolvedBy: bobId });

			const bobApprovals = await getDeletionRequestsForApproval(bobId);
			expect(bobApprovals).toHaveLength(2);
			expect(bobApprovals[0]).toMatchObject({
				activity_id: aliceNewerActivity.id,
				activity_title: `${TEST_PREFIX}-queue-alice-activity-newer`,
				requested_by: aliceId,
				status: 'pending'
			});
			expect(bobApprovals[1]).toMatchObject({
				activity_id: aliceOlderActivity.id,
				activity_title: `${TEST_PREFIX}-queue-alice-activity-older`,
				requested_by: aliceId,
				status: 'pending'
			});

			const bobMine = await getMyDeletionRequests(bobId);
			expect(bobMine).toHaveLength(2);
			expect(bobMine[0]).toMatchObject({
				activity_id: bobNewerActivity.id,
				activity_title: `${TEST_PREFIX}-queue-bob-activity-newer`,
				requested_by: bobId,
				status: 'pending'
			});
			expect(bobMine[1]).toMatchObject({
				activity_id: bobOlderActivity.id,
				activity_title: `${TEST_PREFIX}-queue-bob-activity-older`,
				requested_by: bobId,
				status: 'pending'
			});
		});

	it('resolveDeletionRequest deletes activity when approved and keeps it when rejected', async () => {
const requesterId = await createUser(`${TEST_PREFIX}-requester-resolve`);
const reviewerId = await createUser(`${TEST_PREFIX}-reviewer-resolve`);
const approvedActivity = await createTestActivity(`${TEST_PREFIX}-activity-approved`, requesterId);
const rejectedActivity = await createTestActivity(`${TEST_PREFIX}-activity-rejected-stays`, requesterId);

const approvedRequest = await createDeletionRequest({
activityId: approvedActivity.id,
requestedBy: requesterId
});
const rejectedRequest = await createDeletionRequest({
activityId: rejectedActivity.id,
requestedBy: requesterId
});

		await expect(
			resolveDeletionRequest({ requestId: approvedRequest.id, status: 'approved', resolvedBy: reviewerId })
		).resolves.toMatchObject({
			id: approvedRequest.id,
			status: 'approved'
		});
		const approvedPersisted = await query<{ status: string }>(
			`SELECT status
			 FROM deletion_requests
			 WHERE id = $1`,
			[approvedRequest.id]
		);
		expect(approvedPersisted.rows[0]).toBeUndefined();
		await expect(getActivity(approvedActivity.id)).resolves.toBe(null);

		await expect(
			resolveDeletionRequest({ requestId: rejectedRequest.id, status: 'rejected', resolvedBy: reviewerId })
		).resolves.toMatchObject({
			id: rejectedRequest.id,
			status: 'rejected'
		});
		const rejectedPersisted = await query<{ status: string }>(
			`SELECT status
			 FROM deletion_requests
			 WHERE id = $1`,
			[rejectedRequest.id]
		);
		expect(rejectedPersisted.rows[0]?.status).toBe('rejected');
		await expect(getActivity(rejectedActivity.id)).resolves.toMatchObject({ id: rejectedActivity.id });
	});

	it('resolveDeletionRequest only resolves pending requests', async () => {
		const requesterId = await createUser(`${TEST_PREFIX}-requester-resolve-pending-only`);
		const reviewerId = await createUser(`${TEST_PREFIX}-reviewer-resolve-pending-only`);
		const activity = await createTestActivity(`${TEST_PREFIX}-activity-resolve-pending-only`, requesterId);
		const request = await createDeletionRequest({ activityId: activity.id, requestedBy: requesterId });

		await expect(
			resolveDeletionRequest({ requestId: request.id, status: 'rejected', resolvedBy: reviewerId })
		).resolves.toMatchObject({
			id: request.id,
			status: 'rejected'
		});
		await expect(
			resolveDeletionRequest({ requestId: request.id, status: 'approved', resolvedBy: reviewerId })
		).rejects.toThrow('Pending deletion request not found');
	});

		it('resolveDeletionRequest prevents users from resolving their own requests', async () => {
			const requesterId = await createUser(`${TEST_PREFIX}-requester-self-resolve`);
			const activity = await createTestActivity(`${TEST_PREFIX}-activity-self-resolve`, requesterId);
			const request = await createDeletionRequest({ activityId: activity.id, requestedBy: requesterId });

			await expect(
				resolveDeletionRequest({ requestId: request.id, status: 'approved', resolvedBy: requesterId })
			).rejects.toThrow('Cannot resolve your own deletion request');
		});

	it('allows the same user to create a new request after rejecting their prior request', async () => {
		const requesterId = await createUser(`${TEST_PREFIX}-requester-retry-after-reject`);
		const reviewerId = await createUser(`${TEST_PREFIX}-reviewer-retry-after-reject`);
		const activity = await createTestActivity(`${TEST_PREFIX}-activity-retry-after-reject`, requesterId);
		const firstRequest = await createDeletionRequest({ activityId: activity.id, requestedBy: requesterId });

		await expect(
			resolveDeletionRequest({ requestId: firstRequest.id, status: 'rejected', resolvedBy: reviewerId })
		).resolves.toMatchObject({
			id: firstRequest.id,
			status: 'rejected'
		});

		const secondRequest = await createDeletionRequest({ activityId: activity.id, requestedBy: requesterId });
		expect(secondRequest).toMatchObject({
			activity_id: activity.id,
			requested_by: requesterId,
			status: 'pending'
		});
		expect(secondRequest.id).not.toBe(firstRequest.id);

		const statusCounts = await query<{ status: string; count: number }>(
			`SELECT status, COUNT(*)::int AS count
			 FROM deletion_requests
			 WHERE activity_id = $1
			   AND requested_by_user_id = $2
			 GROUP BY status`,
			[activity.id, requesterId]
		);
		expect(statusCounts.rows).toEqual(
			expect.arrayContaining([
				{ status: 'pending', count: 1 },
				{ status: 'rejected', count: 1 }
			])
		);
	});
});
}
