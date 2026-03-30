import pool from '../config/database.js';

/**
 * Create a new remember entry.
 * @param {number} userId
 * @param {{ key: string, value: string, category?: string, privacy?: string }} entry
 * @returns {Promise<object>}
 */
export async function createEntry(userId, { key, value, category = null, privacy = 'Shared' }) {
  const result = await pool.query(
    `INSERT INTO remember_entries (user_id, key, value, category, privacy)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [userId, key, value, category, privacy]
  );
  return result.rows[0];
}

/**
 * Get entries visible to a user: all Shared entries + their own Private entries.
 * Supports optional filtering by category, privacy, and a search term.
 * @param {number} userId
 * @param {{ category?: string, privacy?: string, search?: string }} filters
 * @returns {Promise<object[]>}
 */
export async function getEntries(userId, filters = {}) {
  const params = [userId];
  const conditions = [
    `(privacy = 'Shared' OR user_id = $1)`,
  ];

  if (filters.category) {
    params.push(filters.category);
    conditions.push(`category = $${params.length}`);
  }

  if (filters.privacy) {
    params.push(filters.privacy);
    conditions.push(`privacy = $${params.length}`);
  }

  if (filters.search) {
    params.push(`%${filters.search}%`);
    conditions.push(`(key ILIKE $${params.length} OR value ILIKE $${params.length})`);
  }

  const where = conditions.join(' AND ');
  const result = await pool.query(
    `SELECT * FROM remember_entries WHERE ${where} ORDER BY created_at DESC`,
    params
  );
  return result.rows;
}

/**
 * Update a remember entry.
 * Shared entries: any user may edit.
 * Private entries: only the owner may edit.
 * @param {number} entryId
 * @param {{ key?: string, value?: string, category?: string, privacy?: string }} updates
 * @param {number} userId
 * @returns {Promise<object>}
 * @throws {Error} with .statusCode on not-found / forbidden
 */
export async function updateEntry(entryId, updates, userId) {
  const existing = await pool.query(
    'SELECT * FROM remember_entries WHERE id = $1',
    [entryId]
  );

  if (existing.rows.length === 0) {
    const err = new Error('Entry not found');
    err.statusCode = 404;
    throw err;
  }

  const entry = existing.rows[0];

  if (entry.privacy === 'Private' && entry.user_id !== userId) {
    const err = new Error('Only the owner can edit a private entry');
    err.statusCode = 403;
    throw err;
  }

  const allowedFields = ['key', 'value', 'category', 'privacy'];
  const setClauses = ['updated_at = CURRENT_TIMESTAMP'];
  const params = [];

  for (const field of allowedFields) {
    if (field in updates) {
      params.push(updates[field]);
      setClauses.push(`${field} = $${params.length}`);
    }
  }

  if (params.length === 0) {
    // No updatable fields provided — return current entry unchanged.
    return entry;
  }

  params.push(entryId);
  const result = await pool.query(
    `UPDATE remember_entries SET ${setClauses.join(', ')} WHERE id = $${params.length} RETURNING *`,
    params
  );
  return result.rows[0];
}

/**
 * Delete a remember entry.
 * Shared entries: any user may delete.
 * Private entries: only the owner may delete.
 * @param {number} entryId
 * @param {number} userId
 * @throws {Error} with .statusCode on not-found / forbidden
 */
export async function deleteEntry(entryId, userId) {
  const existing = await pool.query(
    'SELECT * FROM remember_entries WHERE id = $1',
    [entryId]
  );

  if (existing.rows.length === 0) {
    const err = new Error('Entry not found');
    err.statusCode = 404;
    throw err;
  }

  const entry = existing.rows[0];

  if (entry.privacy === 'Private' && entry.user_id !== userId) {
    const err = new Error('Only the owner can delete a private entry');
    err.statusCode = 403;
    throw err;
  }

  await pool.query('DELETE FROM remember_entries WHERE id = $1', [entryId]);
}

/**
 * Get distinct categories from entries visible to the user.
 * @param {number} userId
 * @returns {Promise<string[]>}
 */
export async function getCategories(userId) {
  const result = await pool.query(
    `SELECT DISTINCT category
     FROM remember_entries
     WHERE (privacy = 'Shared' OR user_id = $1)
       AND category IS NOT NULL
     ORDER BY category`,
    [userId]
  );
  return result.rows.map((r) => r.category);
}
