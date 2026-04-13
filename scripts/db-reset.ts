import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { pool } from '../src/lib/server/db/pool.js';

export function quoteSqlIdentifier(identifier: string) {
	return `"${identifier.replace(/"/g, '""')}"`;
}

export function getDbResetSafetyError(
	argv: readonly string[] = process.argv,
	env: NodeJS.ProcessEnv = process.env
) {
	if (!argv.includes('--confirm')) {
		return 'Refusing to reset the database without --confirm';
	}

	if (env.NODE_ENV === 'production') {
		return 'Refusing to reset the production database';
	}

	if (env.ALLOW_DB_RESET !== 'true') {
		return 'Refusing to reset the database without ALLOW_DB_RESET=true';
	}

	return null;
}

async function main() {
	const safetyError = getDbResetSafetyError();
	if (safetyError) {
		console.error(safetyError);
		process.exitCode = 1;
		return;
	}

	const client = await pool.connect();

	try {
		const { rows } = await client.query<{ current_user: string }>(
			'SELECT current_user'
		);
		const currentUser = rows[0].current_user;
		const currentUserIdentifier = quoteSqlIdentifier(currentUser);

		await client.query('BEGIN');
		await client.query('DROP SCHEMA public CASCADE');
		await client.query(`CREATE SCHEMA public AUTHORIZATION ${currentUserIdentifier}`);
		await client.query('GRANT ALL ON SCHEMA public TO PUBLIC');
		await client.query(`GRANT ALL ON SCHEMA public TO ${currentUserIdentifier}`);
		await client.query('COMMIT');
		console.log('Database reset complete');
	} catch (error) {
		await client.query('ROLLBACK').catch(() => {});
		console.error('Database reset failed:', error);
		process.exitCode = 1;
	} finally {
		client.release();
		await pool.end();
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	void main();
}
