import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	fetch: vi.fn(),
	env: { PLEX_URL: 'http://localhost:32400', PLEX_TOKEN: 'testtoken' }
}));

vi.mock('$env/dynamic/private', () => ({ env: mocks.env }));
vi.stubGlobal('fetch', mocks.fetch);

const { GET } = await import('../../../routes/api/plex/thumb/+server.js');

beforeEach(() => {
	mocks.fetch.mockReset();
	mocks.env.PLEX_URL = 'http://localhost:32400';
	mocks.env.PLEX_TOKEN = 'testtoken';
});

describe('GET /api/plex/thumb', () => {
	it('returns 401 when user is not authenticated', async () => {
		const res = await GET({
			locals: { user: null },
			url: new URL('http://localhost/api/plex/thumb?path=/library/metadata/1/thumb')
		} as never);
		expect(res.status).toBe(401);
		await expect(res.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('returns 400 when path param is missing', async () => {
		const res = await GET({
			locals: { user: { id: 1, username: 'jimmy' } },
			url: new URL('http://localhost/api/plex/thumb')
		} as never);
		expect(res.status).toBe(400);
		await expect(res.json()).resolves.toEqual({ error: 'Missing or invalid path' });
	});

	it('returns 400 when path does not start with /', async () => {
		const res = await GET({
			locals: { user: { id: 1, username: 'jimmy' } },
			url: new URL('http://localhost/api/plex/thumb?path=library/metadata/1/thumb')
		} as never);
		expect(res.status).toBe(400);
		await expect(res.json()).resolves.toEqual({ error: 'Missing or invalid path' });
	});

	it('returns 400 when path contains traversal sequences', async () => {
		const res = await GET({
			locals: { user: { id: 1, username: 'jimmy' } },
			url: new URL('http://localhost/api/plex/thumb?path=/library/../../etc/passwd')
		} as never);
		expect(res.status).toBe(400);
		await expect(res.json()).resolves.toEqual({ error: 'Missing or invalid path' });
	});

	it('fetches from Plex and streams the response', async () => {
		const imageBody = new Uint8Array([1, 2, 3]);
		mocks.fetch.mockResolvedValueOnce(
			new Response(imageBody, {
				status: 200,
				headers: { 'Content-Type': 'image/jpeg' }
			})
		);

		const res = await GET({
			locals: { user: { id: 1, username: 'jimmy' } },
			url: new URL('http://localhost/api/plex/thumb?path=/library/metadata/1/thumb')
		} as never);

		expect(mocks.fetch).toHaveBeenCalledWith(
			'http://localhost:32400/library/metadata/1/thumb?X-Plex-Token=testtoken',
			expect.objectContaining({ headers: expect.objectContaining({ Accept: 'image/*' }) })
		);
		expect(res.status).toBe(200);
		expect(res.headers.get('Content-Type')).toBe('image/jpeg');
	});

	it('returns 502 when Plex returns a non-OK status', async () => {
		mocks.fetch.mockResolvedValueOnce(new Response(null, { status: 404 }));

		const res = await GET({
			locals: { user: { id: 1, username: 'jimmy' } },
			url: new URL('http://localhost/api/plex/thumb?path=/library/metadata/1/thumb')
		} as never);

		expect(res.status).toBe(502);
		await expect(res.json()).resolves.toEqual({ error: 'Plex returned 404' });
	});

	it('returns 502 when fetch throws (Plex unreachable)', async () => {
		mocks.fetch.mockRejectedValueOnce(new Error('ECONNREFUSED'));

		const res = await GET({
			locals: { user: { id: 1, username: 'jimmy' } },
			url: new URL('http://localhost/api/plex/thumb?path=/library/metadata/1/thumb')
		} as never);

		expect(res.status).toBe(502);
		await expect(res.json()).resolves.toEqual({ error: 'Plex unavailable' });
	});
});
