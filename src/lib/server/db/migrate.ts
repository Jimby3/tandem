import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { PoolClient } from 'pg';
import { pool } from './pool.js';

const migrationsDir = path.resolve(process.cwd(), 'migrations');
export const MIGRATION_LOCK_KEY: [number, number] = [0x74616e64, 0x656d6967];

async function ensureMigrationsTable(client: PoolClient) {
	await client.query(`
		CREATE TABLE IF NOT EXISTS _migrations (
			filename TEXT PRIMARY KEY,
			applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)
	`);
}

async function listMigrationFiles() {
	const entries = await readdir(migrationsDir, { withFileTypes: true });

	return entries
		.filter((entry) => entry.isFile() && entry.name.endsWith('.sql'))
		.map((entry) => entry.name)
		.sort();
}

export async function runMigrations() {
	const client = await pool.connect();

	try {
		await client.query('SELECT pg_advisory_lock($1, $2)', MIGRATION_LOCK_KEY);
		await ensureMigrationsTable(client);
		const appliedResult = await client.query<{ filename: string }>(
			'SELECT filename FROM _migrations ORDER BY filename'
		);
		const applied = new Set(appliedResult.rows.map((row) => row.filename));
		const migrationFiles = await listMigrationFiles();

		for (const filename of migrationFiles) {
			if (applied.has(filename)) {
				console.log(`Skipping migration ${filename}`);
				continue;
			}

			const sql = await readFile(path.join(migrationsDir, filename), 'utf8');
			console.log(`Applying migration: ${filename}`);

			await client.query('BEGIN');
			try {
				await client.query(sql);
				await client.query(
					'INSERT INTO _migrations (filename) VALUES ($1) ON CONFLICT (filename) DO NOTHING',
					[filename]
				);
				await client.query('COMMIT');
				console.log(`  ✓ ${filename}`);
				applied.add(filename);
			} catch (error) {
				await client.query('ROLLBACK');
				throw error;
			}
		}
	} finally {
		await client.query('SELECT pg_advisory_unlock($1, $2)', MIGRATION_LOCK_KEY).catch(() => {});
		client.release();
	}
}
