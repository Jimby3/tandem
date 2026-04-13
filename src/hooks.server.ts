import { env } from '$env/dynamic/private';
import { json, redirect, type Handle } from '@sveltejs/kit';
import { startCronJobs } from '$lib/server/cron.js';
import { getSocketServer } from '$lib/server/socketServer.js';
import { verifyToken } from '$lib/server/services/auth.js';

const AUTH_COOKIE_NAME = 'tandem_token';
const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/logout', '/api/push/vapid-key'];

export { getSocketServer };

startCronJobs();

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;

	const authorization = event.request.headers.get('authorization');
	const bearerToken = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
	const cookieToken = event.cookies.get(AUTH_COOKIE_NAME);
	const tokensToTry = [bearerToken, cookieToken].filter(
		(token, index, tokens): token is string => Boolean(token) && tokens.indexOf(token) === index
	);

	for (const token of tokensToTry) {
		try {
			const payload = await verifyToken(token, env.JWT_SECRET);
			event.locals.user = {
				id: payload.sub,
				username: payload.username
			};
			break;
		} catch {
			event.locals.user = null;
		}
	}

	const pathname = event.url.pathname;
	const isPublicPath = PUBLIC_PATHS.some(
		(path) => pathname === path || pathname.startsWith(`${path}/`)
	);

	if (pathname.startsWith('/login') && event.locals.user) {
		throw redirect(303, '/');
	}

	if (event.route.id && pathname.startsWith('/api/') && !isPublicPath && !event.locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	return resolve(event);
};
