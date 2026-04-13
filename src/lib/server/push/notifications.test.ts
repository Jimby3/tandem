import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;
const TEST_PREFIX = `test-notifications-service-${Date.now()}`;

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

	if (databaseName !== 'tandem' && !isTestLikeDatabaseName(databaseName)) {
		throw new Error(`Unsafe DATABASE_URL database for destructive tests: ${databaseName}`);
	}
}

if (!databaseUrl) {
	describe.skip('notification dedup', () => {
		it('skips cleanly when DATABASE_URL is missing', () => {});
	});
} else {
	const [{ query }, { runMigrations }, notificationsService] = await Promise.all([
		import('$lib/server/db/pool.js'),
		import('$lib/server/db/migrate.js'),
		import('./notifications.js')
	]);
	const { logNotification, wasRecentlySent } = notificationsService;
	const safeDatabaseUrl = databaseUrl;
	const type = `${TEST_PREFIX}-dedup`;
	let userId = 0;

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
		await query('DELETE FROM notifications WHERE type = $1', [type]);
		if (userId > 0) {
			await query('DELETE FROM users WHERE id = $1', [userId]);
		}
	}

	beforeAll(async () => {
		assertSafeDestructiveDbTarget(safeDatabaseUrl);
		await runMigrations();
		userId = await createUser(`${TEST_PREFIX}-user`);
		await query('DELETE FROM notifications WHERE type = $1', [type]);
	});

	afterAll(async () => {
		await cleanupTestData();
	});

	describe('notification dedup', () => {
		it('reports not recently sent before any notification', async () => {
			const sent = await wasRecentlySent({ userId, type, windowMinutes: 60 });
			expect(sent).toBe(false);
		});

		it('logs a notification', async () => {
			await logNotification({
				userId,
				type,
				payload: { title: 'Test notification', body: 'Test body' }
			});

			const result = await query<{ count: number }>(
				`SELECT COUNT(*)::int AS count
				 FROM notifications
				 WHERE user_id = $1
					AND type = $2`,
				[userId, type]
			);
			expect(result.rows[0]?.count).toBeGreaterThan(0);
		});

		it('reports recently sent after logging', async () => {
			const sent = await wasRecentlySent({ userId, type, windowMinutes: 60 });
			expect(sent).toBe(true);
		});

		it('reports not recently sent outside the window', async () => {
			const sent = await wasRecentlySent({ userId, type, windowMinutes: 0 });
			expect(sent).toBe(false);
		});
	});
}
