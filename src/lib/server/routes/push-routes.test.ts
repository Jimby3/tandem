import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	query: vi.fn(),
	getPublicKey: vi.fn()
}));

vi.mock('$lib/server/db/pool.js', () => ({
	query: mocks.query
}));

vi.mock('$lib/server/push/vapid.js', () => ({
	getPublicKey: mocks.getPublicKey
}));

const { GET: getVapidKeyRoute } = await import('../../../routes/api/push/vapid-key/+server.js');
const { POST: postSubscribeRoute } = await import('../../../routes/api/push/subscribe/+server.js');
const { DELETE: deleteUnsubscribeRoute } = await import('../../../routes/api/push/unsubscribe/+server.js');

beforeEach(() => {
	mocks.query.mockReset();
	mocks.getPublicKey.mockReset();
});

describe('push routes', () => {
	it('GET /api/push/vapid-key returns the configured public key without auth', async () => {
		mocks.getPublicKey.mockReturnValue('test-public-key');

		const response = await getVapidKeyRoute({} as never);

		expect(response.status).toBe(200);
		expect(mocks.getPublicKey).toHaveBeenCalledTimes(1);
		await expect(response.json()).resolves.toEqual({ publicKey: 'test-public-key' });
	});

	it('POST /api/push/subscribe returns 401 when user is missing', async () => {
		const response = await postSubscribeRoute({
			locals: { user: null },
			request: new Request('http://localhost/api/push/subscribe', {
				method: 'POST',
				body: JSON.stringify({
					endpoint: 'https://example.com/push',
					keys: { p256dh: 'p', auth: 'a' }
				})
			})
		} as never);

		expect(response.status).toBe(401);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('POST /api/push/subscribe returns 400 for invalid body', async () => {
		const response = await postSubscribeRoute({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/push/subscribe', {
				method: 'POST',
				body: JSON.stringify({ endpoint: 'bad-url', keys: {} })
			})
		} as never);

		expect(response.status).toBe(400);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
	});

	it('POST /api/push/subscribe returns 400 for empty key fields', async () => {
		const response = await postSubscribeRoute({
			locals: { user: { id: 1, username: 'alice' } },
			request: new Request('http://localhost/api/push/subscribe', {
				method: 'POST',
				body: JSON.stringify({
					endpoint: 'https://example.com/push',
					keys: { p256dh: '', auth: '' }
				})
			})
		} as never);

		expect(response.status).toBe(400);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
	});

	it('POST /api/push/subscribe upserts subscription and returns ok', async () => {
		mocks.query.mockResolvedValue({ rows: [] });

		const body = {
			endpoint: 'https://example.com/push',
			keys: { p256dh: 'p256', auth: 'auth' }
		};
		const response = await postSubscribeRoute({
			locals: { user: { id: 2, username: 'bob' } },
			request: new Request('http://localhost/api/push/subscribe', {
				method: 'POST',
				body: JSON.stringify(body)
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.query).toHaveBeenCalledTimes(1);
		expect(mocks.query).toHaveBeenCalledWith(
			expect.stringContaining('INSERT INTO push_subscriptions'),
			[2, body.endpoint, JSON.stringify(body)]
		);
		await expect(response.json()).resolves.toEqual({ ok: true });
	});

	it('DELETE /api/push/unsubscribe returns 401 when user is missing', async () => {
		const response = await deleteUnsubscribeRoute({
			locals: { user: null },
			request: new Request('http://localhost/api/push/unsubscribe', {
				method: 'DELETE',
				body: JSON.stringify({ endpoint: 'https://example.com/push' })
			})
		} as never);

		expect(response.status).toBe(401);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('DELETE /api/push/unsubscribe returns 400 for invalid body', async () => {
		const response = await deleteUnsubscribeRoute({
			locals: { user: { id: 2, username: 'bob' } },
			request: new Request('http://localhost/api/push/unsubscribe', {
				method: 'DELETE',
				body: JSON.stringify({ endpoint: 'not-a-url' })
			})
		} as never);

		expect(response.status).toBe(400);
		expect(mocks.query).not.toHaveBeenCalled();
		await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
	});

	it('DELETE /api/push/unsubscribe removes subscription and returns ok', async () => {
		mocks.query.mockResolvedValue({ rows: [] });

		const endpoint = 'https://example.com/push';
		const response = await deleteUnsubscribeRoute({
			locals: { user: { id: 2, username: 'bob' } },
			request: new Request('http://localhost/api/push/unsubscribe', {
				method: 'DELETE',
				body: JSON.stringify({ endpoint })
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.query).toHaveBeenCalledTimes(1);
		expect(mocks.query).toHaveBeenCalledWith(
			'DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2',
			[2, endpoint]
		);
		await expect(response.json()).resolves.toEqual({ ok: true });
	});
});
