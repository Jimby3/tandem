// backend/src/models/CalendarToken.js
import pool from '../db/pool.js';
import { encryptToken, decryptToken } from '../security/tokenCipher.js';

function normalizeTokenRow(row) {
  if (!row) return row;
  return {
    ...row,
    access_token: decryptToken(row.access_token),
    refresh_token: decryptToken(row.refresh_token),
  };
}

/**
 * CalendarToken model for managing Google Calendar OAuth2 tokens
 */
class CalendarToken {
  /**
   * Find a calendar token by user ID and provider
   * @param {number} userId
   * @param {string} provider - default 'google'
   * @returns {Promise<object|null>}
   */
  static async findOne(userId, provider = 'google') {
    const query = `
      SELECT id, user_id, provider, access_token, refresh_token, expiry, created_at, updated_at
      FROM calendar_tokens
      WHERE user_id = $1 AND provider = $2
      LIMIT 1
    `;
    const result = await pool.query(query, [userId, provider]);
    return normalizeTokenRow(result.rows[0] || null);
  }

  /**
   * Create a new calendar token
   * @param {object} data - { userId, provider, accessToken, refreshToken, expiry }
   * @returns {Promise<object>}
   */
  static async create({ userId, provider = 'google', accessToken, refreshToken, expiry }) {
    const query = `
      INSERT INTO calendar_tokens (user_id, provider, access_token, refresh_token, expiry)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (user_id, provider)
      DO UPDATE SET
        access_token = EXCLUDED.access_token,
        refresh_token = EXCLUDED.refresh_token,
        expiry = EXCLUDED.expiry,
        updated_at = CURRENT_TIMESTAMP
      RETURNING id, user_id, provider, access_token, refresh_token, expiry, created_at, updated_at
    `;
    const result = await pool.query(query, [
      userId,
      provider,
      encryptToken(accessToken),
      encryptToken(refreshToken),
      expiry,
    ]);
    return normalizeTokenRow(result.rows[0]);
  }

  /**
   * Update an existing calendar token
   * @param {number} userId
   * @param {object} data - { accessToken, refreshToken, expiry }
   * @returns {Promise<object|null>}
   */
  static async update(userId, { accessToken, refreshToken, expiry }) {
    const query = `
      UPDATE calendar_tokens
      SET access_token = $1, refresh_token = $2, expiry = $3, updated_at = CURRENT_TIMESTAMP
      WHERE user_id = $4
      RETURNING id, user_id, provider, access_token, refresh_token, expiry, created_at, updated_at
    `;
    const result = await pool.query(query, [
      encryptToken(accessToken),
      encryptToken(refreshToken),
      expiry,
      userId,
    ]);
    return normalizeTokenRow(result.rows[0] || null);
  }

  /**
   * Delete a calendar token by user ID
   * @param {number} userId
   * @param {string} provider - default 'google'
   * @returns {Promise<boolean>}
   */
  static async destroy(userId, provider = 'google') {
    const query = 'DELETE FROM calendar_tokens WHERE user_id = $1 AND provider = $2';
    const result = await pool.query(query, [userId, provider]);
    return result.rowCount > 0;
  }

  /**
   * Check if a token is expired or will expire within the given threshold
   * @param {object} token - token object with expiry field
   * @param {number} thresholdMs - milliseconds before expiry to consider "expired" (default 5 min)
   * @returns {boolean}
   */
  static isExpired(token, thresholdMs = 5 * 60 * 1000) {
    if (!token || !token.expiry) return true;
    const expiryTime = new Date(token.expiry).getTime();
    const now = Date.now();
    return expiryTime - now <= thresholdMs;
  }
}

export default CalendarToken;
