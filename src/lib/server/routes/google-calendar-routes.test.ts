import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	getAuthUrl: vi.fn(),
	exchangeCodeForToken: vi.fn(),
	storeToken: vi.fn(),
	disconnectCalendar: vi.fn()
}));

vi.mock('$lib/server/services/calendar.js', () => ({
	getAuthUrl: mocks.getAuthUrl,
	exchangeCodeForToken: mocks.exchangeCodeForToken,
	storeToken: mocks.storeToken,
	disconnectCalendar: mocks.disconnectCalendar
}));

const { GET: getGoogleAuthRoute } = await import('../../../routes/api/auth/google/+server.js');
const { GET: getGoogleCallbackRoute } = await import('../../../routes/api/auth/google/callback/+server.js');
const { DELETE: deleteCalendarDisconnectRoute } = await import(
	'../../../routes/api/settings/calendar/disconnect/+server.js'
);

function createCookies(expectedState?: string) {
	return {
		get: vi.fn(() => expectedState ?? null),
		set: vi.fn(),
		delete: vi.fn()
	};
}

beforeEach(() => {
	Object.values(mocks).forEach((mockFn) => mockFn.mockReset());
});

describe('google calendar auth routes', () => {
	it('GET /api/auth/google redirects unauthenticated users to /login', async () => {
		await expect(
			getGoogleAuthRoute({
				locals: { user: null }
			} as never)
		).rejects.toMatchObject({ status: 302, location: '/login' });
	});

	it('GET /api/auth/google redirects authenticated users to Google consent URL', async () => {
		mocks.getAuthUrl.mockReturnValue('https://accounts.google.com/o/oauth2/auth');
		const cookies = createCookies();

		await expect(
			getGoogleAuthRoute({
				locals: { user: { id: 7, username: 'alice' } },
				cookies
			} as never)
		).rejects.toMatchObject({ status: 302, location: 'https://accounts.google.com/o/oauth2/auth' });
		expect(cookies.set).toHaveBeenCalledWith(
			'google_oauth_state',
			expect.any(String),
			expect.objectContaining({
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				maxAge: 600
			})
		);
		const issuedState = String(cookies.set.mock.calls[0]?.[1] ?? '');
		expect(mocks.getAuthUrl).toHaveBeenCalledWith(issuedState);
	});

	it('GET /api/auth/google/callback redirects unauthenticated users to /login', async () => {
		await expect(
			getGoogleCallbackRoute({
				locals: { user: null },
				url: new URL('http://localhost/api/auth/google/callback?code=abc')
			} as never)
		).rejects.toMatchObject({ status: 302, location: '/login' });
	});

	it('GET /api/auth/google/callback redirects with no_code when code is missing', async () => {
		const cookies = createCookies('expected-state');

		await expect(
			getGoogleCallbackRoute({
				locals: { user: { id: 7, username: 'alice' } },
				url: new URL('http://localhost/api/auth/google/callback'),
				cookies
			} as never)
		).rejects.toMatchObject({ status: 302, location: '/settings?error=no_code' });
	});

	it('GET /api/auth/google/callback stores token and redirects on success', async () => {
		const token = { access_token: 'token-value' };
		const cookies = createCookies('expected-state');
		mocks.exchangeCodeForToken.mockResolvedValue(token);
		mocks.storeToken.mockResolvedValue(undefined);

		await expect(
			getGoogleCallbackRoute({
				locals: { user: { id: 7, username: 'alice' } },
				url: new URL('http://localhost/api/auth/google/callback?code=abc&state=expected-state'),
				cookies
			} as never)
		).rejects.toMatchObject({ status: 302, location: '/settings?calendar=connected' });
		expect(mocks.exchangeCodeForToken).toHaveBeenCalledWith('abc');
		expect(mocks.storeToken).toHaveBeenCalledWith(7, token);
		expect(cookies.delete).toHaveBeenCalledWith('google_oauth_state', { path: '/' });
	});

	it('GET /api/auth/google/callback redirects oauth_state when state is missing or mismatched', async () => {
		const cookies = createCookies('expected-state');

		await expect(
			getGoogleCallbackRoute({
				locals: { user: { id: 7, username: 'alice' } },
				url: new URL('http://localhost/api/auth/google/callback?code=abc&state=wrong-state'),
				cookies
			} as never)
		).rejects.toMatchObject({ status: 302, location: '/settings?error=oauth_state' });
		expect(mocks.exchangeCodeForToken).not.toHaveBeenCalled();
		expect(cookies.delete).not.toHaveBeenCalled();
	});

	it('GET /api/auth/google/callback redirects oauth_failed when exchange fails', async () => {
		const cookies = createCookies('expected-state');
		mocks.exchangeCodeForToken.mockRejectedValue(new Error('oauth failed'));

		await expect(
			getGoogleCallbackRoute({
				locals: { user: { id: 7, username: 'alice' } },
				url: new URL('http://localhost/api/auth/google/callback?code=abc&state=expected-state'),
				cookies
			} as never)
		).rejects.toMatchObject({ status: 302, location: '/settings?error=oauth_failed' });
		expect(mocks.storeToken).not.toHaveBeenCalled();
	});

	it('DELETE /api/settings/calendar/disconnect returns unauthorized without user', async () => {
		await expect(
			deleteCalendarDisconnectRoute({
				locals: { user: null }
			} as never)
		).rejects.toMatchObject({ status: 401, body: { message: 'Unauthorized' } });
	});

	it('DELETE /api/settings/calendar/disconnect clears token for authenticated user', async () => {
		mocks.disconnectCalendar.mockResolvedValue(undefined);

		const response = await deleteCalendarDisconnectRoute({
			locals: { user: { id: 7, username: 'alice' } }
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.disconnectCalendar).toHaveBeenCalledWith(7);
		await expect(response.json()).resolves.toEqual({ ok: true });
	});
});
