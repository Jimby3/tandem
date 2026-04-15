import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import { pool } from '../src/lib/server/db/pool.js';
import { hashPin } from '../src/lib/server/services/auth.js';

export const LOCAL_SEED_USERS = [
	{ username: 'jimmy', pin: '4233' },
	{ username: 'jenna', pin: '6464' }
] as const;

const SELECT_EXISTING_USERS_SQL = 'SELECT id, username FROM users WHERE username = ANY($1::text[])';
const SELECT_USER_BY_USERNAME_SQL = 'SELECT id, username FROM users WHERE username = $1';
const INSERT_USER_SQL =
	'INSERT INTO users (username, pin_hash) VALUES ($1, $2) ON CONFLICT (username) DO NOTHING RETURNING id, username';

type QueryLike = (
	text: string,
	values?: unknown[]
) => Promise<{ rows: Array<{ id: number; username: string }> }>;

type HashPinLike = (pin: string) => Promise<string>;

export function getSeedSafetyError(
	argv: readonly string[] = process.argv,
	env: NodeJS.ProcessEnv = process.env
) {
	const databaseUrl = env.DATABASE_URL;

	if (!databaseUrl) {
		return 'Refusing to seed users without DATABASE_URL';
	}

	if (env.NODE_ENV === 'production') {
		return 'Refusing to seed users in production';
	}

	let url: URL;
	try {
		url = new URL(databaseUrl);
	} catch {
		return 'Refusing to seed users with malformed DATABASE_URL';
	}
	const hostname = url.hostname.toLowerCase();
	const safeHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
	if (!safeHosts.has(hostname)) {
		return `Refusing to seed users on non-local database host: ${url.hostname}`;
	}

	return null;
}

export async function seedLocalUsers(query: QueryLike = pool.query.bind(pool), hash: HashPinLike = hashPin) {
	const usernames = LOCAL_SEED_USERS.map((user) => user.username);
	const existingUsers = await query(SELECT_EXISTING_USERS_SQL, [usernames]);
	const existingByUsername = new Map(existingUsers.rows.map((user) => [user.username, user]));
	const users: Array<{ id: number; username: string }> = [];

	for (const user of LOCAL_SEED_USERS) {
		const existingUser = existingByUsername.get(user.username);
		if (existingUser) {
			users.push(existingUser);
			continue;
		}

		const pinHash = await hash(user.pin);
		const result = await query(INSERT_USER_SQL, [user.username, pinHash]);
		if (result.rows[0]) {
			users.push(result.rows[0]);
			continue;
		}

		const fallback = await query(SELECT_USER_BY_USERNAME_SQL, [user.username]);
		if (fallback.rows[0]) {
			users.push(fallback.rows[0]);
			continue;
		}

		throw new Error(`Failed to seed user ${user.username}`);
	}

	return users;
}

async function main() {
	const safetyError = getSeedSafetyError();
	if (safetyError) {
		console.error(safetyError);
		process.exitCode = 1;
		return;
	}

	try {
		const users = await seedLocalUsers();
		console.log(`Seeded users: ${users.map((user) => user.username).join(', ')}`);
	} catch (error) {
		console.error('User seeding failed:', error);
		process.exitCode = 1;
	} finally {
		await pool.end();
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	void main();
}
