import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.hoisted(() => vi.fn());

const { load } = await import('./+page.js');

describe('activities page load', () => {
	beforeEach(() => {
		fetchMock.mockReset();
	});

	it('returns activities and tags when both requests succeed', async () => {
		const activities = [{ id: 1 }, { id: 2 }];
		const tags = [{ name: 'cozy' }, { name: 'outdoors' }];

		fetchMock
			.mockResolvedValueOnce({
				ok: true,
				json: vi.fn().mockResolvedValueOnce({ activities })
			})
			.mockResolvedValueOnce({
				ok: true,
				json: vi.fn().mockResolvedValueOnce({ tags })
			});

		await expect(load({ fetch: fetchMock } as never)).resolves.toEqual({ activities, tags });
		expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/activities');
		expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/tags');
	});

	it('falls back to empty arrays when requests fail', async () => {
		fetchMock
			.mockResolvedValueOnce({
				ok: false
			})
			.mockResolvedValueOnce({
				ok: false
			});

		await expect(load({ fetch: fetchMock } as never)).resolves.toEqual({ activities: [], tags: [] });
	});
});
