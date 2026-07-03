import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.hoisted(() => vi.fn());

const { load } = await import('./+page.js');

describe('activities archive page load', () => {
	beforeEach(() => {
		fetchMock.mockReset();
	});

	it('requests archived activities and returns them when API succeeds', async () => {
		const activities = [{ id: 4 }, { id: 5 }];
		fetchMock.mockResolvedValueOnce({
			ok: true,
			json: vi.fn().mockResolvedValueOnce({ activities })
		});

		await expect(load({ fetch: fetchMock } as never)).resolves.toEqual({ activities });
		expect(fetchMock).toHaveBeenCalledWith('/api/activities?status=archived');
	});

	it('falls back to an empty list when API fails', async () => {
		fetchMock.mockResolvedValueOnce({ ok: false });

		await expect(load({ fetch: fetchMock } as never)).resolves.toEqual({ activities: [] });
	});
});
