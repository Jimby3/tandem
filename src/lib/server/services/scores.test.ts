import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;
const TEST_PREFIX = `test-scores-service-${Date.now()}`;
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
	describe.skip('scores service', () => {
		it('skips cleanly when DATABASE_URL is missing', () => {});
	});
} else {
	const [{ query }, { runMigrations }, activitiesService, scoresService] = await Promise.all([
		import('$lib/server/db/pool.js'),
		import('$lib/server/db/migrate.js'),
		import('./activities.js'),
		import('./scores.js')
	]);

	const { createActivity, getActivity } = activitiesService;
	const { getBothScores, getScoresForActivity, submitScore } = scoresService;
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

	describe('scores service', () => {
		it('submitScore upserts by activity_id and user_id', async () => {
			const creatorId = await createUser(`${TEST_PREFIX}-creator-upsert`);
			const scorerId = await createUser(`${TEST_PREFIX}-scorer-upsert`);
			const activity = await createActivity({
				title: `${TEST_PREFIX}-activity-upsert`,
				effort_level: 'medium',
				location_type: 'home',
				created_by: creatorId
			});

			await submitScore(activity.id, scorerId, 3);
			await submitScore(activity.id, scorerId, 9);

			const scores = await getScoresForActivity(activity.id);
			expect(scores).toHaveLength(1);
			expect(scores[0]).toMatchObject({
				activity_id: activity.id,
				user_id: scorerId,
				score: 9
			});
		});

		it('getScoresForActivity returns rows for one activity only', async () => {
			const creatorId = await createUser(`${TEST_PREFIX}-creator-list`);
			const scorerId = await createUser(`${TEST_PREFIX}-scorer-list`);
			const activityOne = await createActivity({
				title: `${TEST_PREFIX}-activity-one`,
				effort_level: 'low',
				location_type: 'home',
				created_by: creatorId
			});
			const activityTwo = await createActivity({
				title: `${TEST_PREFIX}-activity-two`,
				effort_level: 'high',
				location_type: 'out',
				created_by: creatorId
			});

			await submitScore(activityOne.id, scorerId, 4);
			await submitScore(activityTwo.id, scorerId, 8);

			const scores = await getScoresForActivity(activityOne.id);
			expect(scores).toHaveLength(1);
			expect(scores[0]?.activity_id).toBe(activityOne.id);
		});

		it('getBothScores hides partner score until both users submit', async () => {
			const creatorId = await createUser(`${TEST_PREFIX}-creator-hidden`);
			const myUserId = await createUser(`${TEST_PREFIX}-me-hidden`);
			const partnerUserId = await createUser(`${TEST_PREFIX}-partner-hidden`);
			const activity = await createActivity({
				title: `${TEST_PREFIX}-activity-hidden`,
				effort_level: 'medium',
				location_type: 'home',
				created_by: creatorId
			});

			await submitScore(activity.id, myUserId, 7);

			await expect(getBothScores(activity.id, myUserId, partnerUserId)).resolves.toEqual({
				myScore: 7,
				partnerScore: null,
				bothSubmitted: false,
				average: null
			});
		});

		it('moves activity scoring to ready once both submit and does not over-advance later', async () => {
			const creatorId = await createUser(`${TEST_PREFIX}-creator-status`);
			const myUserId = await createUser(`${TEST_PREFIX}-me-status`);
			const partnerUserId = await createUser(`${TEST_PREFIX}-partner-status`);
			const activity = await createActivity({
				title: `${TEST_PREFIX}-activity-status`,
				effort_level: 'high',
				location_type: 'out',
				created_by: creatorId
			});

			await submitScore(activity.id, myUserId, 6);
			await submitScore(activity.id, partnerUserId, 8);

			await expect(getBothScores(activity.id, myUserId, partnerUserId)).resolves.toEqual({
				myScore: 6,
				partnerScore: 8,
				bothSubmitted: true,
				average: 7
			});
			await expect(getActivity(activity.id)).resolves.toMatchObject({ status: 'ready' });

			await expect(getBothScores(activity.id, myUserId, partnerUserId)).resolves.toEqual({
				myScore: 6,
				partnerScore: 8,
				bothSubmitted: true,
				average: 7
			});
			await expect(getActivity(activity.id)).resolves.toMatchObject({ status: 'ready' });

			await submitScore(activity.id, myUserId, 10);
			await expect(getBothScores(activity.id, myUserId, partnerUserId)).resolves.toEqual({
				myScore: 10,
				partnerScore: 8,
				bothSubmitted: true,
				average: 9
			});
			await expect(getActivity(activity.id)).resolves.toMatchObject({ status: 'ready' });
		});
	});
}
