import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
getAllTags: vi.fn(),
upsertTags: vi.fn()
}));

vi.mock('$lib/server/services/tags.js', () => ({
getAllTags: mocks.getAllTags,
upsertTags: mocks.upsertTags
}));

const { GET, POST } = await import('../../../routes/api/tags/+server.js');

beforeEach(() => {
mocks.getAllTags.mockReset();
mocks.upsertTags.mockReset();
});

describe('tags route', () => {
it('returns unauthorized when user is missing', async () => {
const response = await GET({ locals: { user: null } } as never);

expect(response.status).toBe(401);
await expect(response.json()).resolves.toEqual({ error: 'Unauthorized' });
});

it('returns all tags for authenticated user', async () => {
mocks.getAllTags.mockResolvedValue([{ id: 1, name: 'fun' }]);

const response = await GET({
locals: { user: { id: 5, username: 'alice' } }
} as never);

expect(response.status).toBe(200);
await expect(response.json()).resolves.toEqual({ tags: [{ id: 1, name: 'fun' }] });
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
});
