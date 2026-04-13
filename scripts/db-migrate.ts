import 'dotenv/config';
import { pool } from '../src/lib/server/db/pool.js';
import { runMigrations } from '../src/lib/server/db/migrate.js';

async function main() {
	try {
		await runMigrations();
		console.log('Database migrations completed');
	} catch (error) {
		console.error('Database migration failed:', error);
		process.exitCode = 1;
	} finally {
		await pool.end();
	}
}

void main();
