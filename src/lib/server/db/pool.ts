import pg from 'pg';

declare global {
	// eslint-disable-next-line no-var
	var _tandemPool: pg.Pool | undefined;
}

function createPool() {
	if (!process.env.DATABASE_URL) {
		throw new Error('DATABASE_URL is required');
	}

	return new pg.Pool({
		connectionString: process.env.DATABASE_URL,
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
