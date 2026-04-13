import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;
const TEST_PREFIX = `test-pin-change-${Date.now()}`;

function isTestLikeDatabaseName(name: string) {
	return /^(?:test(?:[-_.].*)?|.*[-_.]test(?:[-_.].*)?)$/i.test(name);
}

function assertSafeDbTarget(urlString: string) {
	const url = new URL(urlString);
	const hostname = url.hostname.toLowerCase();
	const databaseName = decodeURIComponent(url.pathname.replace(/^\/+/, '')).toLowerCase();
	const safeHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

	if (!safeHosts.has(hostname)) {
		throw new Error(`Unsafe DATABASE_URL host for pin test: ${url.hostname}`);
	}

	if (databaseName !== 'tandem' && !isTestLikeDatabaseName(databaseName)) {
		throw new Error(`Unsafe DATABASE_URL database for pin test: ${databaseName}`);
	}
}

if (!databaseUrl) {
	describe.skip('PIN change', () => {
		it('skips when DATABASE_URL is missing', () => {});
	});
} else {
	const [{ query }, { runMigrations }, { hashPin, verifyPin }] = await Promise.all([
		import('$lib/server/db/pool.js'),
		import('$lib/server/db/migrate.js'),
		import('$lib/server/services/auth.js')
	]);
	const { changePinForUser } = await import('./change-pin.js');
	const safeDatabaseUrl = databaseUrl;
	let userId = 0;

	async function cleanupTestData() {
		assertSafeDbTarget(safeDatabaseUrl);
		await query('DELETE FROM users WHERE username LIKE $1', [`${TEST_PREFIX}%`]);
	}

	beforeAll(async () => {
		assertSafeDbTarget(safeDatabaseUrl);
		await runMigrations();
		await cleanupTestData();

		const originalHash = await hashPin('1234');
		const result = await query<{ id: number | string }>(
			`INSERT INTO users (username, pin_hash)
			 VALUES ($1, $2)
			 RETURNING id`,
			[`${TEST_PREFIX}-user`, originalHash]
		);
		userId = Number(result.rows[0]?.id);
	});

	afterAll(async () => {
		await cleanupTestData();
	});

	describe('PIN change', () => {
		it('changes the PIN hash in the database', async () => {
			const before = await query<{ pin_hash: string }>('SELECT pin_hash FROM users WHERE id = $1', [userId]);
			const beforeHash = before.rows[0]?.pin_hash;
			expect(beforeHash).toBeTypeOf('string');

			await changePinForUser(userId, '9999', beforeHash ?? '');
			const updated = await query<{ pin_hash: string }>('SELECT pin_hash FROM users WHERE id = $1', [userId]);
			const updatedHash = updated.rows[0]?.pin_hash;
			expect(updatedHash).toBeTypeOf('string');
			await expect(verifyPin('9999', updatedHash ?? '')).resolves.toBe(true);

			await changePinForUser(userId, '1234', updatedHash ?? '');
			const reset = await query<{ pin_hash: string }>('SELECT pin_hash FROM users WHERE id = $1', [userId]);
			await expect(verifyPin('1234', reset.rows[0]?.pin_hash ?? '')).resolves.toBe(true);
		});
	});
}
