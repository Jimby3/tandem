import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPlexLibrary } from './plex.js';

const { fetchMock } = vi.hoisted(() => {
	return { fetchMock: vi.fn() };
});

vi.mock('$env/dynamic/private', () => ({
	env: {
		PLEX_URL: 'http://plex.local:32400/',
		PLEX_TOKEN: 'token&needs=encoding'
	}
}));

vi.stubGlobal('fetch', fetchMock);

describe('plex service', () => {
	beforeEach(() => {
		fetchMock.mockReset();
	});

	it('returns an empty list when Plex responds with a non-ok status', async () => {
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		fetchMock.mockResolvedValueOnce({
			ok: false,
			status: 503
		});

		await expect(fetchPlexLibrary()).resolves.toEqual([]);
		expect(fetchMock).toHaveBeenCalledWith(
			'http://plex.local:32400/library/sections?X-Plex-Token=token%26needs%3Dencoding',
			expect.objectContaining({
				headers: { Accept: 'application/json' }
			})
		);
		consoleErrorSpy.mockRestore();
	});
});
