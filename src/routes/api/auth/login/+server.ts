import { json, type RequestHandler } from '@sveltejs/kit';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { env } from '$env/dynamic/private';
import { pool } from '$lib/server/db/pool.js';
import { hashPin, signToken, verifyPin } from '$lib/server/services/auth.js';

const AUTH_COOKIE_NAME = 'tandem_token';
const AUTH_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

const loginSchema = z.object({
	username: z.string().min(1).max(50),
	pin: z.string().min(4).max(12)
});

function toSafeUserId(id: number | string) {
	const parsed = typeof id === 'number' ? id : Number(id);
	return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

export const POST: RequestHandler = async ({ cookies, request }) => {
	let body: unknown;

	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const parsed = loginSchema.safeParse(body);

	if (!parsed.success) {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	let user: { id: number | string; username: string; pin_hash: string } | undefined;
	let client: PoolClient | undefined;

	try {
		const result = await pool.query<{ id: number | string; username: string; pin_hash: string }>(
			'SELECT id, username, pin_hash FROM users WHERE username = $1 LIMIT 1',
			[parsed.data.username]
		);
		user = result.rows[0];

		if (!user) {
			client = await pool.connect();

			await client.query('BEGIN');
			await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE');

			const recheckResult = await client.query<{ id: number | string; username: string; pin_hash: string }>(
				'SELECT id, username, pin_hash FROM users WHERE username = $1 LIMIT 1',
				[parsed.data.username]
			);
			user = recheckResult.rows[0];

			if (!user) {
				const countResult = await client.query<{ count: number }>(
					'SELECT COUNT(*)::int AS count FROM users'
				);

				if (countResult.rows[0].count < 2) {
					const pinHash = await hashPin(parsed.data.pin);
					const createResult = await client.query<{ id: number | string; username: string; pin_hash: string }>(
						'INSERT INTO users (username, pin_hash) VALUES ($1, $2) RETURNING id, username, pin_hash',
						[parsed.data.username, pinHash]
					);
					user = createResult.rows[0];
				}
			}

			await client.query('COMMIT');
		}
	} catch (error) {
		if (client) {
			await client.query('ROLLBACK').catch(() => {});
		}
		throw error;
	} finally {
		client?.release();
	}

	if (!user) {
		return json({ error: 'Invalid credentials' }, { status: 401 });
	}

	const isValidPin = await verifyPin(parsed.data.pin, user.pin_hash);

	if (!isValidPin) {
		return json({ error: 'Invalid credentials' }, { status: 401 });
	}

	const userId = toSafeUserId(user.id);
	if (!userId) {
		return json({ error: 'Invalid credentials' }, { status: 401 });
	}

	const token = await signToken(
		{ sub: userId, username: user.username },
		env.JWT_SECRET
	);

	cookies.set(AUTH_COOKIE_NAME, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: env.NODE_ENV === 'production',
		maxAge: AUTH_COOKIE_MAX_AGE
	});

	return json({
		user: {
			id: userId,
			username: user.username
		}
	});
};
