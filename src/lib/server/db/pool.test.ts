import { afterAll, describe, it, expect } from 'vitest';
import { pool, query } from './pool.js';

afterAll(async () => {
	await pool.end();
});

describe('db pool', () => {
  it('connects and executes a query', async () => {
    const result = await query('SELECT 1 AS n');
    expect(result.rows[0].n).toBe(1);
  });
});
