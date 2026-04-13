import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { verifyTokenMock, startCronJobsMock } = vi.hoisted(() => ({
	verifyTokenMock: vi.fn(),
	startCronJobsMock: vi.fn()
}));

vi.mock('$lib/server/services/auth.js', () => ({
	verifyToken: verifyTokenMock
}));

vi.mock('$lib/server/cron.js', () => ({
	startCronJobs: startCronJobsMock
}));

const { handle } = await import('./hooks.server.js');

beforeEach(() => {
	verifyTokenMock.mockReset();
});

afterAll(() => {
	verifyTokenMock.mockReset();
	startCronJobsMock.mockReset();
});

describe('auth hook', () => {
	it('starts cron jobs once when hooks module loads', () => {
		expect(startCronJobsMock).toHaveBeenCalledTimes(1);
	});

	it('allows public paths through without a token', async () => {
		const resolve = vi.fn(() => new Response('ok'));

		const response = await handle({
			event: {
				locals: {},
				cookies: {
					get: () => null
				},
				request: new Request('http://localhost/login'),
				route: { id: '/login' },
				url: new URL('http://localhost/login')
			} as never,
			resolve
		} as never);

		expect(resolve).toHaveBeenCalledTimes(1);
		expect(response.status).toBe(200);
		expect(await response.text()).toBe('ok');
	});

	it('allows /api/push/vapid-key through without a token', async () => {
		const resolve = vi.fn(() => new Response('ok'));

		const response = await handle({
			event: {
				locals: {},
				cookies: {
					get: () => null
				},
				request: new Request('http://localhost/api/push/vapid-key'),
				route: { id: '/api/push/vapid-key' },
				url: new URL('http://localhost/api/push/vapid-key')
			} as never,
			resolve
		} as never);

		expect(resolve).toHaveBeenCalledTimes(1);
		expect(response.status).toBe(200);
		expect(await response.text()).toBe('ok');
	});

	it('redirects /login to root when already authenticated on the server', async () => {
		verifyTokenMock.mockResolvedValue({ sub: 42, username: 'alice' });

		await expect(
			handle({
				event: {
					locals: {},
					cookies: {
						get: () => 'cookie-token'
					},
					request: new Request('http://localhost/login'),
					route: { id: '/login' },
					url: new URL('http://localhost/login')
				} as never,
				resolve: vi.fn()
			} as never)
		).rejects.toMatchObject({ status: 303, location: '/' });
	});

	it('lets page routes resolve and defers page auth gating to layout loads', async () => {
		const resolve = vi.fn(() => new Response('ok'));

		const response = await handle({
			event: {
				locals: {},
				cookies: {
					get: () => null
				},
				request: new Request('http://localhost/dashboard'),
				route: { id: '/dashboard' },
				url: new URL('http://localhost/dashboard')
			} as never,
			resolve
		} as never);

		expect(resolve).toHaveBeenCalledTimes(1);
		expect(response.status).toBe(200);
	});

	it('returns 401 for protected api routes when unauthenticated', async () => {
		const response = await handle({
			event: {
				locals: {},
				cookies: {
					get: () => null
				},
				request: new Request('http://localhost/api/private'),
				route: { id: '/api/private' },
				url: new URL('http://localhost/api/private')
			} as never,
			resolve: vi.fn()
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('does not treat auth-like prefixes as public routes', async () => {
		const response = await handle({
			event: {
				locals: {},
				cookies: {
					get: () => null
				},
				request: new Request('http://localhost/api/auth/login-anything'),
				route: { id: '/api/auth/login-anything' },
				url: new URL('http://localhost/api/auth/login-anything')
			} as never,
			resolve: vi.fn()
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('passes a valid token through and populates locals.user', async () => {
		verifyTokenMock.mockResolvedValue({ sub: 42, username: 'alice' });
		const resolve = vi.fn((event) => new Response(JSON.stringify(event.locals.user)));

		const response = await handle({
			event: {
				locals: {},
				cookies: {
					get: () => null
				},
				request: new Request('http://localhost/dashboard', {
					headers: { authorization: 'Bearer valid-token' }
				}),
				route: { id: '/dashboard' },
				url: new URL('http://localhost/dashboard')
			} as never,
			resolve
		} as never);

		expect(verifyTokenMock).toHaveBeenCalledWith('valid-token', expect.any(String));
		expect(resolve).toHaveBeenCalledTimes(1);
		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({ id: 42, username: 'alice' });
	});

	it('accepts a cookie token when authorization header is missing', async () => {
		verifyTokenMock.mockResolvedValue({ sub: 7, username: 'cookie-user' });
		const resolve = vi.fn((event) => new Response(JSON.stringify(event.locals.user)));

		const response = await handle({
			event: {
				locals: {},
				cookies: {
					get: () => 'cookie-token'
				},
				request: new Request('http://localhost/dashboard'),
				route: { id: '/dashboard' },
				url: new URL('http://localhost/dashboard')
			} as never,
			resolve
		} as never);

		expect(verifyTokenMock).toHaveBeenCalledWith('cookie-token', expect.any(String));
		expect(resolve).toHaveBeenCalledTimes(1);
		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({ id: 7, username: 'cookie-user' });
	});

	it('falls back to the cookie token when the bearer token is invalid', async () => {
		verifyTokenMock
			.mockRejectedValueOnce(new Error('invalid bearer'))
			.mockResolvedValueOnce({ sub: 8, username: 'cookie-fallback' });
		const resolve = vi.fn((event) => new Response(JSON.stringify(event.locals.user)));

		const response = await handle({
			event: {
				locals: {},
				cookies: {
					get: () => 'cookie-token'
				},
				request: new Request('http://localhost/dashboard', {
					headers: { authorization: 'Bearer bad-token' }
				}),
				route: { id: '/dashboard' },
				url: new URL('http://localhost/dashboard')
			} as never,
			resolve
		} as never);

		expect(verifyTokenMock).toHaveBeenNthCalledWith(1, 'bad-token', expect.any(String));
		expect(verifyTokenMock).toHaveBeenNthCalledWith(2, 'cookie-token', expect.any(String));
		expect(resolve).toHaveBeenCalledTimes(1);
		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({ id: 8, username: 'cookie-fallback' });
	});
});
