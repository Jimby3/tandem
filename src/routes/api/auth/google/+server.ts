import { redirect, type RequestHandler } from '@sveltejs/kit';
import { randomBytes } from 'node:crypto';

import { getAuthUrl } from '$lib/server/services/calendar.js';

const GOOGLE_OAUTH_STATE_COOKIE = 'google_oauth_state';
const GOOGLE_OAUTH_STATE_TTL_SECONDS = 10 * 60;

export const GET: RequestHandler = async ({ locals, cookies }) => {
	if (!locals.user) {
		throw redirect(302, '/login');
	}

	const state = randomBytes(24).toString('hex');
	cookies.set(GOOGLE_OAUTH_STATE_COOKIE, state, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		maxAge: GOOGLE_OAUTH_STATE_TTL_SECONDS
	});

	throw redirect(302, getAuthUrl(state));
};
