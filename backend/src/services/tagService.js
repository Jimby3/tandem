import pool from '../config/database.js';

/**
 * Get all tags: predefined first, then custom, alphabetically within each group.
 * @returns {Promise<object[]>}
 */
export async function getAllTags() {
  const result = await pool.query(
    `SELECT * FROM tags
     ORDER BY is_predefined DESC, name ASC`
  );
  return result.rows;
}

/**
 * Create a custom tag (is_predefined = false).
 * Returns the existing tag if the name already exists (case-insensitive match
 * on the stored name via ON CONFLICT).
 * @param {string} name
 * @returns {Promise<object>}
 */
export async function createTag(name) {
  const trimmed = name.trim();
  const result = await pool.query(
    `INSERT INTO tags (name, is_predefined)
     VALUES ($1, FALSE)
     ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
     RETURNING *`,
    [trimmed]
  );
  return result.rows[0];
}

/**
 * Delete a custom (non-predefined) tag and remove it from activity_tags.
 * @param {number} tagId
 * @throws {Error} with .statusCode on not-found or attempt to delete predefined
 */
export async function deleteTag(tagId) {
  const existing = await pool.query('SELECT * FROM tags WHERE id = $1', [tagId]);

  if (existing.rows.length === 0) {
    const err = new Error('Tag not found');
    err.statusCode = 404;
    throw err;
  }

  if (existing.rows[0].is_predefined) {
    const err = new Error('Predefined tags cannot be deleted');
    err.statusCode = 403;
    throw err;
  }

  // Remove junction rows first (FK constraint), then the tag itself.
  await pool.query('DELETE FROM activity_tags WHERE tag_id = $1', [tagId]);
  await pool.query('DELETE FROM tags WHERE id = $1', [tagId]);
}
