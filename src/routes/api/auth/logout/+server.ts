import { json, type RequestHandler } from '@sveltejs/kit';

const AUTH_COOKIE_NAME = 'tandem_token';

export const POST: RequestHandler = async ({ cookies }) => {
	cookies.delete(AUTH_COOKIE_NAME, { path: '/' });
	return json({ ok: true });
};
