import { json, type RequestHandler } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

const AUTH_COOKIE_NAME = 'tandem_token';

export const POST: RequestHandler = async ({ cookies }) => {
	cookies.delete(AUTH_COOKIE_NAME, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: env.NODE_ENV === 'production'
	});
	return json({ ok: true });
};
