// backend/tests/plexService.test.js
import { jest } from '@jest/globals';
import { getLibraryMeta, syncAndFilter } from '../src/services/plexService.js';
import { cleanDatabase } from './setup.js';

// Silence pool noise in tests
import pool from '../src/config/database.js';

beforeAll(() => {
  process.env.PLEX_URL = 'http://plex.test';
  process.env.PLEX_TOKEN = 'test-token';
});

beforeEach(async () => {
  await cleanDatabase();
});

afterAll(async () => {
  await pool.end();
});

const mockSections = {
  MediaContainer: {
    Directory: [
      { key: '1', type: 'movie', title: 'Movies' },
      { key: '2', type: 'show', title: 'TV Shows' },
    ],
  },
};

const mockMovieGenres = {
  MediaContainer: { Directory: [{ title: 'Action' }, { title: 'Comedy' }] },
};

const mockShowGenres = {
  MediaContainer: { Directory: [{ title: 'Drama' }, { title: 'Action' }] },
};

const mockMovieItems = {
  MediaContainer: {
    Metadata: [
      {
        ratingKey: 'plex-1',
        title: 'Test Movie',
        type: 'movie',
        summary: 'A test movie',
        year: 2020,
        duration: 7200000,
        thumb: '/library/metadata/plex-1/thumb/1',
        Genre: [{ tag: 'Action' }],
      },
    ],
  },
};

function mockFetch(...responses) {
  let call = 0;
  global.fetch = jest.fn(() => {
    const body = responses[call++] || responses[responses.length - 1];
    return Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
  });
}

describe('getLibraryMeta', () => {
  it('returns available types and merged genres from all sections', async () => {
    mockFetch(mockSections, mockMovieGenres, mockShowGenres);
    const meta = await getLibraryMeta();
    expect(meta.types).toEqual(['movie', 'show']);
    expect(meta.genres).toContain('Action');
    expect(meta.genres).toContain('Drama');
    expect(meta.genres).toContain('Comedy');
    // Genres should be sorted and deduplicated
    expect(meta.genres.filter((g) => g === 'Action').length).toBe(1);
    expect(meta.genres).toEqual([...meta.genres].sort());
  });

  it('throws 503 when Plex is unreachable', async () => {
    global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 503 }));
    await expect(getLibraryMeta()).rejects.toMatchObject({ statusCode: 503 });
  });
});

describe('syncAndFilter', () => {
  it('upserts items and returns filtered watch items', async () => {
    mockFetch(mockSections, mockMovieItems, { MediaContainer: { Metadata: [] } });
    const items = await syncAndFilter({ type: 'movie' });
    expect(Array.isArray(items)).toBe(true);
  });
});
