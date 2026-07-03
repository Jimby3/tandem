import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	getAllTags: vi.fn(),
	upsertTags: vi.fn(),
	renameTag: vi.fn(),
	deleteTag: vi.fn()
}));

vi.mock('$lib/server/services/tags.js', () => ({
	getAllTags: mocks.getAllTags,
	upsertTags: mocks.upsertTags,
	renameTag: mocks.renameTag,
	deleteTag: mocks.deleteTag
}));

const { GET, POST } = await import('../../../routes/api/tags/+server.js');
const { PATCH, DELETE } = await import('../../../routes/api/tags/[id]/+server.js');

	beforeEach(() => {
	mocks.getAllTags.mockReset();
	mocks.upsertTags.mockReset();
	mocks.renameTag.mockReset();
	mocks.deleteTag.mockReset();
});

describe('tags route', () => {
it('returns unauthorized when user is missing', async () => {
const response = await GET({ locals: { user: null } } as never);

expect(response.status).toBe(401);
await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
});

	it('returns all tags for authenticated user', async () => {
	mocks.getAllTags.mockResolvedValue([{ id: 1, name: 'fun', usage_count: 2 }]);

const response = await GET({
locals: { user: { id: 5, username: 'alice' } }
} as never);

	expect(response.status).toBe(200);
	await expect(response.json()).resolves.toEqual({ tags: [{ id: 1, name: 'fun', usage_count: 2 }] });
});

it('returns 400 when POST body is invalid', async () => {
const response = await POST({
locals: { user: { id: 5, username: 'alice' } },
request: new Request('http://localhost/api/tags', {
method: 'POST',
body: JSON.stringify({ names: 'fun' })
})
} as never);

expect(response.status).toBe(400);
await expect(response.json()).resolves.toEqual({ error: 'Invalid request body' });
});

it('upserts tags and returns ids for valid POST body', async () => {
mocks.upsertTags.mockResolvedValue([1, 2]);

const response = await POST({
locals: { user: { id: 5, username: 'alice' } },
request: new Request('http://localhost/api/tags', {
method: 'POST',
body: JSON.stringify({ names: ['Fun', 'Outdoors'] })
})
} as never);

expect(response.status).toBe(200);
	expect(mocks.upsertTags).toHaveBeenCalledWith(['Fun', 'Outdoors']);
	await expect(response.json()).resolves.toEqual({ tagIds: [1, 2] });
});

	it('PATCH returns 400 for invalid tag id', async () => {
		const response = await PATCH({
			locals: { user: { id: 5, username: 'alice' } },
			params: { id: 'abc' },
			request: new Request('http://localhost/api/tags/abc', {
				method: 'PATCH',
				body: JSON.stringify({ name: 'new-name' })
			})
		} as never);

		expect(response.status).toBe(400);
		await expect(response.json()).resolves.toEqual({ error: 'Invalid tag id' });
	});

	it('PATCH returns unauthorized when user is missing', async () => {
		const response = await PATCH({
			locals: { user: null },
			params: { id: '1' },
			request: new Request('http://localhost/api/tags/1', {
				method: 'PATCH',
				body: JSON.stringify({ name: 'renamed' })
			})
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});

	it('PATCH renames a tag and returns updated tag', async () => {
		mocks.renameTag.mockResolvedValue({ id: 3, name: 'outdoors', usage_count: 4 });

		const response = await PATCH({
			locals: { user: { id: 5, username: 'alice' } },
			params: { id: '3' },
			request: new Request('http://localhost/api/tags/3', {
				method: 'PATCH',
				body: JSON.stringify({ name: 'Outdoors' })
			})
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.renameTag).toHaveBeenCalledWith(3, 'Outdoors');
		await expect(response.json()).resolves.toEqual({
			tag: { id: 3, name: 'outdoors', usage_count: 4 }
		});
	});

	it('PATCH returns 404 when tag is missing', async () => {
		mocks.renameTag.mockResolvedValue(null);

		const response = await PATCH({
			locals: { user: { id: 5, username: 'alice' } },
			params: { id: '999' },
			request: new Request('http://localhost/api/tags/999', {
				method: 'PATCH',
				body: JSON.stringify({ name: 'missing' })
			})
		} as never);

		expect(response.status).toBe(404);
		await expect(response.json()).resolves.toEqual({ error: 'Tag not found' });
	});

	it('DELETE removes a tag', async () => {
		mocks.deleteTag.mockResolvedValue(true);

		const response = await DELETE({
			locals: { user: { id: 5, username: 'alice' } },
			params: { id: '3' }
		} as never);

		expect(response.status).toBe(200);
		expect(mocks.deleteTag).toHaveBeenCalledWith(3);
		await expect(response.json()).resolves.toEqual({ ok: true });
	});

	it('DELETE returns 404 when tag is missing', async () => {
		mocks.deleteTag.mockResolvedValue(false);

		const response = await DELETE({
			locals: { user: { id: 5, username: 'alice' } },
			params: { id: '404' }
		} as never);

		expect(response.status).toBe(404);
		await expect(response.json()).resolves.toEqual({ error: 'Tag not found' });
	});

	it('DELETE returns unauthorized when user is missing', async () => {
		const response = await DELETE({
			locals: { user: null },
			params: { id: '1' }
		} as never);

		expect(response.status).toBe(401);
		await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
	});
});
