import { beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.hoisted(() => vi.fn());

const { load } = await import('./+page.js');

describe('activity detail page load', () => {
	beforeEach(() => {
		fetchMock.mockReset();
	});

	it('returns the requested activity when the API succeeds', async () => {
		const activity = { id: 9, title: 'Picnic' };
		fetchMock.mockResolvedValueOnce({
			ok: true,
			json: vi.fn().mockResolvedValueOnce({ activity })
		});

		await expect(
			load({
				params: { id: '9' },
				fetch: fetchMock
			} as never)
		).resolves.toEqual({ activity });
		expect(fetchMock).toHaveBeenCalledWith('/api/activities/9');
	});

	it('throws a 404 when the API response is not ok', async () => {
		fetchMock.mockResolvedValueOnce({
			ok: false
		});

		await expect(
			load({
				params: { id: '9' },
				fetch: fetchMock
			} as never)
		).rejects.toMatchObject({ status: 404, body: { message: 'Activity not found' } });
	});
});
