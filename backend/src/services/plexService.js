// backend/src/services/plexService.js
import pool from '../config/database.js';
import { config } from '../config/env.js';

function plexConfig() {
  return {
    url: (process.env.PLEX_URL || config.plex.url || '').trim(),
    token: (process.env.PLEX_TOKEN || config.plex.token || '').trim(),
  };
}

function plexHeaders() {
  return { Accept: 'application/json', 'X-Plex-Token': plexConfig().token };
}

async function fetchPlex(path) {
  const url = `${plexConfig().url}${path}`;
  const res = await fetch(url, { headers: plexHeaders() });
  if (!res.ok) {
    const err = new Error('Plex request failed — is Plex running?');
    err.statusCode = 503;
    throw err;
  }
  return res.json();
}

/**
 * Returns available content types and genres from Plex library sections.
 * Uses the lightweight /genre endpoint — does not sync all items.
 */
export async function getLibraryMeta() {
  const data = await fetchPlex('/library/sections');
  const sections = data.MediaContainer.Directory || [];
  const movieSections = sections.filter((s) => s.type === 'movie');
  const showSections = sections.filter((s) => s.type === 'show');

  const types = [];
  if (movieSections.length) types.push('movie');
  if (showSections.length) types.push('show');

  const genreSet = new Set();
  for (const section of [...movieSections, ...showSections]) {
    const genreData = await fetchPlex(`/library/sections/${section.key}/genre`);
    const genres = genreData.MediaContainer.Directory || [];
    genres.forEach((g) => genreSet.add(g.title));
  }

  return { types, genres: [...genreSet].sort() };
}

/**
 * Syncs matching Plex library items into watch_items, then returns a
 * random subset of up to 20 items matching the provided filters.
 * @param {{ type?: 'movie'|'show', genres?: string[], max_duration?: number }} filters
 */
export async function syncAndFilter(filters = {}) {
  const { url: plexUrl, token: plexToken } = plexConfig();
  if (!plexUrl || !plexToken) {
    const err = new Error('Plex is not configured — set PLEX_URL and PLEX_TOKEN');
    err.statusCode = 503;
    throw err;
  }

  const data = await fetchPlex('/library/sections');
  const sections = data.MediaContainer.Directory || [];

  let targetSections = sections.filter((s) => s.type === 'movie' || s.type === 'show');
  if (filters.type) {
    targetSections = targetSections.filter((s) => s.type === filters.type);
  }

  // Sync all items from matching sections into watch_items
  for (const section of targetSections) {
    const itemData = await fetchPlex(`/library/sections/${section.key}/all`);
    const items = itemData.MediaContainer.Metadata || [];

    for (const item of items) {
      const posterUrl = item.thumb
        ? `${plexUrl}${item.thumb}?X-Plex-Token=${plexToken}`
        : null;
      const genres = (item.Genre || []).map((g) => g.tag);
      const durationMinutes = item.duration ? Math.round(item.duration / 60000) : null;

      await pool.query(
        `INSERT INTO watch_items (plex_id, title, type, poster_url, summary, genres, duration_minutes, year, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
         ON CONFLICT (plex_id) DO UPDATE SET
           title = EXCLUDED.title, type = EXCLUDED.type, poster_url = EXCLUDED.poster_url,
           summary = EXCLUDED.summary, genres = EXCLUDED.genres,
           duration_minutes = EXCLUDED.duration_minutes, year = EXCLUDED.year,
           updated_at = CURRENT_TIMESTAMP`,
        [item.ratingKey, item.title, item.type, posterUrl, item.summary || null, genres, durationMinutes, item.year || null]
      );
    }
  }

  // Query synced items with filters applied, random order, limit 20
  const params = [];
  const conditions = [];

  if (filters.type) {
    params.push(filters.type);
    conditions.push(`type = $${params.length}`);
  }
  if (filters.genres && filters.genres.length > 0) {
    params.push(filters.genres);
    conditions.push(`genres && $${params.length}::text[]`);
  }
  if (filters.max_duration) {
    params.push(Number(filters.max_duration));
    conditions.push(`(duration_minutes IS NULL OR duration_minutes <= $${params.length})`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.map((c) => `(${c})`).join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT * FROM watch_items ${where} ORDER BY RANDOM() LIMIT 20`,
    params
  );

  if (result.rows.length === 0) {
    const err = new Error('No content matches those filters');
    err.statusCode = 400;
    throw err;
  }

  return result.rows;
}
