import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPin, verifyPin } from '$lib/server/services/auth.js';

const JWT_SECRET = 'test-secret-test-secret-test-secret-test';

const { dbState, poolQueryMock, clientQueryMock, connectMock, releaseMock } = vi.hoisted(() => {
	const state = {
		users: [] as Array<{ id: number | string; username: string; pin_hash: string }>,
		nextId: 1
	};

	const poolQueryMock = vi.fn(async (text: string, values?: unknown[]) => {
		if (text === 'SELECT id, username, pin_hash FROM users WHERE username = $1 LIMIT 1') {
			const username = String(values?.[0]);
			return { rows: state.users.filter((user) => user.username === username).slice(0, 1) };
		}

		throw new Error(`Unexpected query: ${text}`);
	});

	const clientQueryMock = vi.fn(async (text: string, values?: unknown[]) => {
		if (text === 'BEGIN' || text === 'COMMIT' || text === 'ROLLBACK') {
			return { rows: [] };
		}

		if (text === 'LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE') {
			return { rows: [] };
		}

		if (text === 'SELECT id, username, pin_hash FROM users WHERE username = $1 LIMIT 1') {
			const username = String(values?.[0]);
			return { rows: state.users.filter((user) => user.username === username).slice(0, 1) };
		}

		if (text === 'SELECT COUNT(*)::int AS count FROM users') {
			return { rows: [{ count: state.users.length }] };
		}

		if (text === 'INSERT INTO users (username, pin_hash) VALUES ($1, $2) RETURNING id, username, pin_hash') {
			const username = String(values?.[0]);
			const pinHash = String(values?.[1]);
			const user = { id: state.nextId++, username, pin_hash: pinHash };
			state.users.push(user);
			return { rows: [user] };
		}

		throw new Error(`Unexpected query: ${text}`);
	});

	const releaseMock = vi.fn();
	const connectMock = vi.fn(async () => ({
		query: clientQueryMock,
		release: releaseMock
	}));

	return {
		dbState: state,
		poolQueryMock,
		clientQueryMock,
		connectMock,
		releaseMock
	};
});

const makeCookies = () => ({
	set: vi.fn()
});

vi.mock('$lib/server/db/pool.js', () => ({
	pool: {
		query: poolQueryMock,
		connect: connectMock
	}
}));

const { POST } = await import('../../../routes/api/auth/login/+server.js');

beforeEach(() => {
	dbState.users = [];
	dbState.nextId = 1;
	process.env.JWT_SECRET = JWT_SECRET;
	poolQueryMock.mockClear();
	clientQueryMock.mockClear();
	connectMock.mockClear();
	releaseMock.mockClear();
});

afterAll(() => {
	delete process.env.JWT_SECRET;
});

describe('login route', () => {
	it('returns the logged-in user for an existing user with a valid pin', async () => {
		const pin_hash = await hashPin('1234');
		dbState.users.push({ id: 7, username: 'alice', pin_hash });
		const cookies = makeCookies();

		const response = await POST({
			request: new Request('http://localhost/api/auth/login', {
				method: 'POST',
				body: JSON.stringify({ username: 'alice', pin: '1234' })
			}),
			cookies
		} as never);

		expect(response.status).toBe(200);
		expect(cookies.set).toHaveBeenCalledWith(
			'tandem_token',
			expect.any(String),
			expect.objectContaining({
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: false
			})
		);
		await expect(response.json()).resolves.toEqual({
			user: { id: 7, username: 'alice' }
		});
		expect(clientQueryMock).not.toHaveBeenCalled();
		expect(connectMock).not.toHaveBeenCalled();
	});

	it('accepts database bigint ids returned as strings', async () => {
		const pin_hash = await hashPin('1234');
		dbState.users.push({ id: '7', username: 'alice', pin_hash });
		const cookies = makeCookies();

		const response = await POST({
			request: new Request('http://localhost/api/auth/login', {
				method: 'POST',
				body: JSON.stringify({ username: 'alice', pin: '1234' })
			}),
			cookies
		} as never);

		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toEqual({
			user: { id: 7, username: 'alice' }
		});
	});

	it('rejects non-numeric bigint user ids returned from the database', async () => {
		const pin_hash = await hashPin('1234');
		dbState.users.push({ id: 'not-a-number', username: 'alice', pin_hash });
		const cookies = makeCookies();

		const response = await POST({
			request: new Request('http://localhost/api/auth/login', {
				method: 'POST',
				body: JSON.stringify({ username: 'alice', pin: '1234' })
			}),
			cookies
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Invalid credentials' });
	});

	it('rejects out-of-safe-range bigint user ids returned from the database', async () => {
		const pin_hash = await hashPin('1234');
		dbState.users.push({ id: '9007199254740992', username: 'alice', pin_hash });
		const cookies = makeCookies();

		const response = await POST({
			request: new Request('http://localhost/api/auth/login', {
				method: 'POST',
				body: JSON.stringify({ username: 'alice', pin: '1234' })
			}),
			cookies
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Invalid credentials' });
	});

	it('sets an auth cookie on successful login', async () => {
		const pin_hash = await hashPin('1234');
		dbState.users.push({ id: 7, username: 'alice', pin_hash });
		const cookies = makeCookies();

		const response = await POST({
			request: new Request('http://localhost/api/auth/login', {
				method: 'POST',
				body: JSON.stringify({ username: 'alice', pin: '1234' })
			}),
			cookies
		} as never);

		expect(response.status).toBe(200);
		expect(cookies.set).toHaveBeenCalledWith(
			'tandem_token',
			expect.any(String),
			expect.objectContaining({
				path: '/',
				httpOnly: true,
				sameSite: 'lax',
				secure: false
			})
		);
		expect(connectMock).not.toHaveBeenCalled();
	});

	it('rejects an invalid pin for an existing user', async () => {
		const pin_hash = await hashPin('1234');
		dbState.users.push({ id: 7, username: 'alice', pin_hash });
		const cookies = makeCookies();

		const response = await POST({
			request: new Request('http://localhost/api/auth/login', {
				method: 'POST',
				body: JSON.stringify({ username: 'alice', pin: '9999' })
			}),
			cookies
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Invalid credentials' });
	});

	it('bootstraps the first user when fewer than two users exist', async () => {
		dbState.users.push({ id: 1, username: 'existing', pin_hash: await hashPin('1111') });
		const cookies = makeCookies();

		const response = await POST({
			request: new Request('http://localhost/api/auth/login', {
				method: 'POST',
				body: JSON.stringify({ username: 'new-admin', pin: '2222' })
			}),
			cookies
		} as never);

		expect(response.status).toBe(200);
		await expect(response.json()).resolves.toMatchObject({
			user: { id: expect.any(Number), username: 'new-admin' }
		});
		expect(dbState.users).toHaveLength(2);
		await expect(verifyPin('2222', dbState.users[1].pin_hash)).resolves.toBe(true);
		expect(connectMock).toHaveBeenCalledTimes(1);
		expect(releaseMock).toHaveBeenCalledTimes(1);
		expect(poolQueryMock.mock.calls.map(([text]) => text)).toEqual([
			'SELECT id, username, pin_hash FROM users WHERE username = $1 LIMIT 1',
		]);
		expect(clientQueryMock.mock.calls.map(([text]) => text)).toEqual([
			'BEGIN',
			'LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE',
			'SELECT id, username, pin_hash FROM users WHERE username = $1 LIMIT 1',
			'SELECT COUNT(*)::int AS count FROM users',
			'INSERT INTO users (username, pin_hash) VALUES ($1, $2) RETURNING id, username, pin_hash',
			'COMMIT'
		]);
	});

	it('does not bootstrap when two or more users already exist', async () => {
		dbState.users.push(
			{ id: 1, username: 'alice', pin_hash: await hashPin('1111') },
			{ id: 2, username: 'bob', pin_hash: await hashPin('2222') }
		);
		const cookies = makeCookies();

		const response = await POST({
			request: new Request('http://localhost/api/auth/login', {
				method: 'POST',
				body: JSON.stringify({ username: 'new-admin', pin: '3333' })
			}),
			cookies
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Invalid credentials' });
		expect(clientQueryMock).not.toHaveBeenCalledWith(
			'INSERT INTO users (username, pin_hash) VALUES ($1, $2) RETURNING id, username, pin_hash',
			expect.anything()
		);
	});
});
