import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;
const TEST_PREFIX = `test-scores-queue-${Date.now()}`;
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
		throw new Error(
			'Unsafe DATABASE_URL database for destructive tests: tandem requires ALLOW_DESTRUCTIVE_DB_TESTS=true'
		);
	}

	if (databaseName !== 'tandem' && !isTestLikeDatabaseName(databaseName)) {
		throw new Error(`Unsafe DATABASE_URL database for destructive tests: ${databaseName}`);
	}
}

if (!databaseUrl) {
	describe.skip('scores scoring queue', () => {
		it('skips cleanly when DATABASE_URL is missing', () => {});
	});
} else {
	const [{ query }, { runMigrations }, activitiesService, scoresService] = await Promise.all([
		import('$lib/server/db/pool.js'),
		import('$lib/server/db/migrate.js'),
		import('./activities.js'),
		import('./scores.js')
	]);

	const { createActivity } = activitiesService;
	const { submitScore, getActivitiesAwaitingMyScore } = scoresService;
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

	describe('scores scoring queue', () => {
		it('returns only scoring activities that the user has not scored yet', async () => {
			const meUserId = await createUser(`${TEST_PREFIX}-me`);
			const partnerUserId = await createUser(`${TEST_PREFIX}-partner`);

			const awaiting = await createActivity({
				title: `${TEST_PREFIX}-awaiting`,
				effort_level: 'low',
				location_type: 'home',
				created_by: partnerUserId
			});
			const alreadyScored = await createActivity({
				title: `${TEST_PREFIX}-already-scored`,
				effort_level: 'medium',
				location_type: 'out',
				created_by: partnerUserId
			});
			const readyActivity = await createActivity({
				title: `${TEST_PREFIX}-ready`,
				effort_level: 'high',
				location_type: 'home',
				created_by: partnerUserId
			});

			await query(`UPDATE activities SET status = 'ready'::activity_status WHERE id = $1`, [readyActivity.id]);
			await submitScore(alreadyScored.id, meUserId, 7);

			const queue = await getActivitiesAwaitingMyScore(meUserId);

			expect(queue.map((activity) => activity.id)).toContain(awaiting.id);
			expect(queue.map((activity) => activity.id)).not.toContain(alreadyScored.id);
			expect(queue.map((activity) => activity.id)).not.toContain(readyActivity.id);
			expect(queue.every((activity) => activity.status === 'scoring')).toBe(true);
		});
	});
}
