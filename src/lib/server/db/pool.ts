import pg from 'pg';
import { env } from '$env/dynamic/private';

declare global {
	// eslint-disable-next-line no-var
	var _tandemPool: pg.Pool | undefined;
}

function createPool() {
	const databaseUrl = env.DATABASE_URL || process.env.DATABASE_URL;
	if (!databaseUrl) {
		throw new Error('DATABASE_URL is required');
	}

	return new pg.Pool({
		connectionString: databaseUrl,
		max: 10,
		idleTimeoutMillis: 30000
	});
}

const pool = globalThis._tandemPool ?? createPool();

if (!globalThis._tandemPool) {
	globalThis._tandemPool = pool;
	pool.on('error', (error) => {
		console.error('Unexpected DB pool error:', error);
	});
}

export { pool };

export function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
	text: string,
	values?: unknown[]
) {
	return pool.query<T>(text, values);
}
