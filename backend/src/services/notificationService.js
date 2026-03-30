import pool from '../config/database.js';

/**
 * Create a notification for a user.
 * @param {number} userId
 * @param {{ type: string, message: string, relatedActivityId?: number, relatedScheduleId?: number }} opts
 * @returns {Promise<object>}
 */
export async function createNotification(userId, {
  type,
  message,
  relatedActivityId = null,
  relatedScheduleId = null,
}) {
  const result = await pool.query(
    `INSERT INTO notifications
       (user_id, type, message, related_activity_id, related_schedule_id, batch_date)
     VALUES ($1, $2, $3, $4, $5, CURRENT_DATE)
     RETURNING *`,
    [userId, type, message, relatedActivityId, relatedScheduleId]
  );
  return result.rows[0];
}

/**
 * Get all unread notifications for a user, newest first.
 * @param {number} userId
 * @returns {Promise<object[]>}
 */
export async function getUnreadNotifications(userId) {
  const result = await pool.query(
    `SELECT * FROM notifications
     WHERE user_id = $1 AND is_read = FALSE
     ORDER BY created_at DESC`,
    [userId]
  );
  return result.rows;
}

/**
 * Get notifications for a user grouped by batch_date.
 * Returns an object keyed by date string with arrays of notifications.
 * @param {number} userId
 * @returns {Promise<Record<string, object[]>>}
 */
export async function getBatchedNotifications(userId) {
  const result = await pool.query(
    `SELECT * FROM notifications
     WHERE user_id = $1
     ORDER BY batch_date DESC, created_at DESC`,
    [userId]
  );

  const batches = {};
  for (const row of result.rows) {
    const key = row.batch_date
      ? row.batch_date.toISOString().slice(0, 10)
      : 'no-date';
    if (!batches[key]) batches[key] = [];
    batches[key].push(row);
  }
  return batches;
}

/**
 * Mark a single notification as read (only if it belongs to userId).
 * @param {number} notificationId
 * @param {number} userId
 * @returns {Promise<object>}
 * @throws {Error} with .statusCode on not-found / forbidden
 */
export async function markAsRead(notificationId, userId) {
  const existing = await pool.query(
    'SELECT * FROM notifications WHERE id = $1',
    [notificationId]
  );

  if (existing.rows.length === 0) {
    const err = new Error('Notification not found');
    err.statusCode = 404;
    throw err;
  }

  if (existing.rows[0].user_id !== userId) {
    const err = new Error('Forbidden');
    err.statusCode = 403;
    throw err;
  }

  const result = await pool.query(
    `UPDATE notifications SET is_read = TRUE WHERE id = $1 RETURNING *`,
    [notificationId]
  );
  return result.rows[0];
}

/**
 * Mark all notifications for a user as read.
 * @param {number} userId
 * @returns {Promise<void>}
 */
export async function markAllAsRead(userId) {
  await pool.query(
    'UPDATE notifications SET is_read = TRUE WHERE user_id = $1',
    [userId]
  );
}

/**
 * Count unread notifications for a user.
 * @param {number} userId
 * @returns {Promise<number>}
 */
export async function getUnreadCount(userId) {
  const result = await pool.query(
    'SELECT COUNT(*) AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE',
    [userId]
  );
  return parseInt(result.rows[0].count, 10);
}
