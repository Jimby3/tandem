import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPlexLibrary, parsePlexItems } from './plex.js';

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

	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('parses Plex XML media items into decision items', () => {
		const mockXml = `<?xml version="1.0" encoding="UTF-8"?>
<MediaContainer>
  <Video ratingKey="1" title="The Grand Budapest Hotel" year="2014"
         thumb="/library/metadata/1/thumb" contentRating="R"
         summary="A concierge and lobby boy steal paintings."
         duration="5940000" />
  <Video ratingKey="2" title="Parasite" year="2019"
         thumb="/library/metadata/2/thumb" contentRating="R"
         summary="A poor family schemes to become employed by a wealthy family."
         duration="8088000" />
</MediaContainer>`;

		const items = parsePlexItems(mockXml, 'http://plex.local:32400', 'plex-token');
		expect(items).toHaveLength(2);
		expect(items[0]?.item_data).toMatchObject({
			title: 'The Grand Budapest Hotel',
			year: '2014',
			content_rating: 'R'
		});
		expect((items[0]?.item_data as { thumb_url: string }).thumb_url).toContain(
			'http://plex.local:32400/library/metadata/1/thumb'
		);
		expect((items[1]?.item_data as { title: string }).title).toBe('Parasite');
	});

	it('parses non-self-closing video tags and normalizes thumb URLs', () => {
		const mockXml = `<?xml version="1.0" encoding="UTF-8"?>
<MediaContainer>
	<Video ratingKey="3" title="Inception" thumb="/library/metadata/3/thumb"></Video>
</MediaContainer>`;

		const items = parsePlexItems(mockXml, 'http://plex.local:32400/', 'token&with=chars');
		expect(items).toHaveLength(1);
		expect((items[0]?.item_data as { thumb_url: string }).thumb_url).toBe(
			'http://plex.local:32400/library/metadata/3/thumb?X-Plex-Token=token%26with%3Dchars'
		);
	});

	it('matches exact attribute keys instead of partial key names', () => {
		const mockXml = `<?xml version="1.0" encoding="UTF-8"?>
<MediaContainer>
	<Video mytitle="Wrong Value" title="Correct Value" />
</MediaContainer>`;

		const items = parsePlexItems(mockXml, 'http://plex.local:32400', 'plex-token');
		expect((items[0]?.item_data as { title: string }).title).toBe('Correct Value');
	});

	it('returns an empty list when Plex responds with a non-ok status', async () => {
		const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		fetchMock.mockResolvedValueOnce({
			ok: false,
			status: 503
		});

		await expect(fetchPlexLibrary()).resolves.toEqual([]);
		expect(fetchMock).toHaveBeenCalledWith(
			'http://plex.local:32400/library/sections/all/allLeaves?X-Plex-Token=token%26needs%3Dencoding',
			expect.objectContaining({
				headers: { Accept: 'application/xml' }
			})
		);
		consoleErrorSpy.mockRestore();
	});
});
