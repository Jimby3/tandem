import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	query: vi.fn()
}));

vi.mock('$lib/server/db/pool.js', () => ({
	query: mocks.query
}));

const { PUT: putNotificationsRoute } = await import('../../../routes/api/settings/notifications/+server.js');
const { GET: getMeRoute } = await import('../../../routes/api/me/+server.js');

beforeEach(() => {
	mocks.query.mockReset();
});

describe('settings routes', () => {
	it('PUT /api/settings/notifications returns 401 when user is missing', async () => {
		const response = await putNotificationsRoute({
			locals: { user: null },
			request: new Request('http://localhost/api/settings/notifications', {
				method: 'PUT',
				body: JSON.stringify({ enabled: true })
			})
		} as never);

		expect(response.status).toBe(401);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('PUT /api/settings/notifications returns 400 for malformed JSON', async () => {
		const response = await putNotificationsRoute({
			locals: { user: { id: 2, username: 'bob' } },
			request: new Request('http://localhost/api/settings/notifications', {
				method: 'PUT',
				body: '{'
			})
		} as never);

		expect(response.status).toBe(400);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
	});

	it('PUT /api/settings/notifications returns 400 for invalid schema', async () => {
		const response = await putNotificationsRoute({
			locals: { user: { id: 2, username: 'bob' } },
			request: new Request('http://localhost/api/settings/notifications', {
				method: 'PUT',
				body: JSON.stringify({ enabled: 'yes' })
			})
		} as never);

		expect(response.status).toBe(400);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
	});

	it('PUT /api/settings/notifications updates the user preference', async () => {
		mocks.query.mockResolvedValue({ rows: [{ id: 2 }] });

		const response = await putNotificationsRoute({
			locals: { user: { id: 2, username: 'bob' } },
			request: new Request('http://localhost/api/settings/notifications', {
				method: 'PUT',
				body: JSON.stringify({ enabled: false })
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.query).toHaveBeenCalledTimes(1);
		expect(mocks.query).toHaveBeenCalledWith(
			'UPDATE users SET notifications_enabled = $1 WHERE id = $2 RETURNING id',
			[false, 2]
		);
		await expect(response.json()).resolves.toEqual({ ok: true });
	});

	it('PUT /api/settings/notifications returns 404 when user row is missing', async () => {
		mocks.query.mockResolvedValue({ rows: [] });

		const response = await putNotificationsRoute({
			locals: { user: { id: 2, username: 'bob' } },
			request: new Request('http://localhost/api/settings/notifications', {
				method: 'PUT',
				body: JSON.stringify({ enabled: true })
			})
		} as never);

		expect(response.status).toBe(404);
		await expect(response.json()).resolves.toEqual({ error: 'User not found' });
	});

	it('GET /api/me returns 401 when user is missing', async () => {
		const response = await getMeRoute({
			locals: { user: null }
		} as never);

		expect(response.status).toBe(401);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('GET /api/me returns 404 when user row is missing', async () => {
		mocks.query.mockResolvedValue({ rows: [] });

		const response = await getMeRoute({
			locals: { user: { id: 3, username: 'alice' } }
		} as never);

		expect(response.status).toBe(404);
		expect(mocks.query).toHaveBeenCalledTimes(1);
		expect(mocks.query.mock.calls[0]?.[0]).toEqual(expect.stringContaining('google_calendar_token IS NOT NULL'));
		expect(mocks.query.mock.calls[0]?.[0]).toEqual(expect.stringContaining('lower(partner_user.username)'));
		expect(mocks.query.mock.calls[0]?.[1]).toEqual([3]);
		await expect(response.json()).resolves.toEqual({ error: 'User not found' });
	});

	it('GET /api/me returns current user profile data', async () => {
		mocks.query.mockResolvedValue({
			rows: [{ id: 3, username: 'alice', notifications_enabled: false, has_calendar: true, partner_username: 'bob' }]
		});

		const response = await getMeRoute({
			locals: { user: { id: 3, username: 'alice' } }
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.query).toHaveBeenCalledTimes(1);
		expect(mocks.query.mock.calls[0]?.[0]).toEqual(expect.stringContaining('google_calendar_token IS NOT NULL'));
		expect(mocks.query.mock.calls[0]?.[0]).toEqual(expect.stringContaining('lower(partner_user.username)'));
		expect(mocks.query.mock.calls[0]?.[1]).toEqual([3]);
		await expect(response.json()).resolves.toEqual({
			id: 3,
			username: 'alice',
			notifications_enabled: false,
			has_calendar: true,
			partner_username: 'bob'
		});
	});
});
