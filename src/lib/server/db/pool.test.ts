import { afterAll, describe, it, expect } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
	describe.skip('db pool', () => {
		it('skips cleanly when DATABASE_URL is missing', () => {});
	});
} else {
	const { pool, query } = await import('./pool.js');

	afterAll(async () => {
		await pool.end();
	});

	describe('db pool', () => {
		it('connects and executes a query', async () => {
			const result = await query('SELECT 1 AS n');
			expect(result.rows[0].n).toBe(1);
		});
	});
}
