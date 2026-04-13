import { redirect, type RequestHandler } from '@sveltejs/kit';

import { exchangeCodeForToken, storeToken } from '$lib/server/services/calendar.js';

const GOOGLE_OAUTH_STATE_COOKIE = 'google_oauth_state';

export const GET: RequestHandler = async ({ url, locals, cookies }) => {
	if (!locals.user) {
		throw redirect(302, '/login');
	}

	const code = url.searchParams.get('code');
	if (!code) {
		throw redirect(302, '/settings?error=no_code');
	}

	const state = url.searchParams.get('state');
	const expectedState = cookies.get(GOOGLE_OAUTH_STATE_COOKIE);
	if (!state || !expectedState || state !== expectedState) {
		throw redirect(302, '/settings?error=oauth_state');
	}
	cookies.delete(GOOGLE_OAUTH_STATE_COOKIE, { path: '/' });

	try {
		const token = await exchangeCodeForToken(code);
		await storeToken(locals.user.id, token);
	} catch {
		throw redirect(302, '/settings?error=oauth_failed');
	}

	throw redirect(302, '/settings?calendar=connected');
};
