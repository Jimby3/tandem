import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.hoisted(() => vi.fn());

const { load } = await import('./+page.js');

describe('home page load', () => {
	beforeEach(() => {
		fetchMock.mockReset();
	});

	it('returns upcoming schedule when request succeeds', async () => {
		const upcoming = { id: 11, activity_id: 9, status: 'accepted' };
		fetchMock.mockResolvedValueOnce({
			ok: true,
			json: vi.fn().mockResolvedValueOnce(upcoming)
		});

		await expect(load({ fetch: fetchMock } as never)).resolves.toEqual({ upcoming });
		expect(fetchMock).toHaveBeenCalledWith('/api/schedules/upcoming');
	});

	it('returns null upcoming when request is not ok', async () => {
		fetchMock.mockResolvedValueOnce({ ok: false });

		await expect(load({ fetch: fetchMock } as never)).resolves.toEqual({ upcoming: null });
		expect(fetchMock).toHaveBeenCalledWith('/api/schedules/upcoming');
	});

	it('returns null upcoming when request throws', async () => {
		fetchMock.mockRejectedValueOnce(new Error('network error'));

		await expect(load({ fetch: fetchMock } as never)).resolves.toEqual({ upcoming: null });
		expect(fetchMock).toHaveBeenCalledWith('/api/schedules/upcoming');
	});
});
