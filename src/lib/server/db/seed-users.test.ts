import { describe, expect, it, vi } from 'vitest';
import { LOCAL_SEED_USERS, getSeedSafetyError, seedLocalUsers } from '../../../../scripts/seed-users.js';

describe('seedLocalUsers', () => {
	it('defines the expected local users', () => {
		expect(LOCAL_SEED_USERS).toEqual([
			{ username: 'jimmy', pin: '4233' },
			{ username: 'jenna', pin: '6464' }
		]);
	});

	it('upserts users so reruns do not create duplicates', async () => {
		const usersByName = new Map<string, { id: number; username: string; pin_hash: string }>();
		let nextId = 1;

		const query = vi.fn(async (text: string, values?: unknown[]) => {
			if (text === 'SELECT id, username FROM users WHERE username = ANY($1::text[])') {
				const usernames = values?.[0] as string[];
				return {
					rows: usernames
						.map((username) => usersByName.get(username))
						.filter((user): user is { id: number; username: string; pin_hash: string } => Boolean(user))
						.map((user) => ({ id: user.id, username: user.username }))
				};
			}

			if (text === 'SELECT id, username FROM users WHERE username = $1') {
				const username = String(values?.[0]);
				const user = usersByName.get(username);
				return { rows: user ? [{ id: user.id, username: user.username }] : [] };
			}

			if (
				text ===
				'INSERT INTO users (username, pin_hash) VALUES ($1, $2) ON CONFLICT (username) DO NOTHING RETURNING id, username'
			) {
				const username = String(values?.[0]);
				const pin_hash = String(values?.[1]);
				const user = { id: nextId++, username, pin_hash };
				usersByName.set(username, user);
				return { rows: [{ id: user.id, username: user.username }] };
			}

			throw new Error(`Unexpected query: ${text}`);
		});
		const hashPin = vi.fn(async (pin: string) => `hash:${pin}`);

		await seedLocalUsers(query, hashPin);
		await seedLocalUsers(query, hashPin);

		expect(usersByName.size).toBe(2);
		expect(usersByName.get('jimmy')).toMatchObject({ username: 'jimmy', pin_hash: 'hash:4233' });
		expect(usersByName.get('jenna')).toMatchObject({ username: 'jenna', pin_hash: 'hash:6464' });
		expect(query).toHaveBeenCalledTimes(4);
		expect(hashPin).toHaveBeenCalledTimes(2);
	});

	it('handles concurrent-safe insert fallback when conflict returns no row', async () => {
		const query = vi.fn(async (text: string, values?: unknown[]) => {
			if (text === 'SELECT id, username FROM users WHERE username = ANY($1::text[])') {
				return { rows: [] };
			}

			if (
				text ===
				'INSERT INTO users (username, pin_hash) VALUES ($1, $2) ON CONFLICT (username) DO NOTHING RETURNING id, username'
			) {
				const username = String(values?.[0]);
				if (username === 'jimmy') {
					return { rows: [] };
				}
				return { rows: [{ id: 2, username }] };
			}

			if (text === 'SELECT id, username FROM users WHERE username = $1') {
				return { rows: [{ id: 1, username: String(values?.[0]) }] };
			}

			throw new Error(`Unexpected query: ${text}`);
		});
		const hashPin = vi.fn(async (pin: string) => `hash:${pin}`);

		const users = await seedLocalUsers(query, hashPin);

		expect(users).toEqual([
			{ id: 1, username: 'jimmy' },
			{ id: 2, username: 'jenna' }
		]);
		expect(query).toHaveBeenCalledWith('SELECT id, username FROM users WHERE username = $1', ['jimmy']);
	});

	it('blocks unsafe targets for seeding', () => {
		expect(getSeedSafetyError(['node', 'seed-users.ts'], { DATABASE_URL: '', NODE_ENV: 'development' })).toBe(
			'Refusing to seed users without DATABASE_URL'
		);
		expect(
			getSeedSafetyError(['node', 'seed-users.ts'], {
				DATABASE_URL: 'postgres://user:pass@db.example.com:5432/tandem',
				NODE_ENV: 'development'
			})
		).toBe('Refusing to seed users on non-local database host: db.example.com');
		expect(
			getSeedSafetyError(['node', 'seed-users.ts'], {
				DATABASE_URL: 'postgres://user:pass@localhost:5432/tandem',
				NODE_ENV: 'production'
			})
		).toBe('Refusing to seed users in production');
		expect(
			getSeedSafetyError(['node', 'seed-users.ts'], {
				DATABASE_URL: 'postgres://user:pass@localhost:5432/tandem_test',
				NODE_ENV: 'development'
			})
		).toBeNull();
		expect(
			getSeedSafetyError(['node', 'seed-users.ts'], {
				DATABASE_URL: 'not a valid url',
				NODE_ENV: 'development'
			})
		).toBe('Refusing to seed users with malformed DATABASE_URL');
	});
});
