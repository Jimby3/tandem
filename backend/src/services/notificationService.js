import pool from '../config/database.js';
import { sendPushNotification } from './pushService.js';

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
       (user_id, type, message, related_activity_id, related_schedule_id, batch_date, is_read)
     VALUES ($1, $2, $3, $4, $5, CURRENT_DATE, FALSE)
     ON CONFLICT (user_id, type, COALESCE(related_activity_id, 0), COALESCE(related_schedule_id, 0))
     WHERE (is_read = FALSE)
     DO UPDATE
       SET message = EXCLUDED.message,
           batch_date = EXCLUDED.batch_date
     RETURNING *`,
    [userId, type, message, relatedActivityId, relatedScheduleId]
  );
  return result.rows[0];
}

/**
 * Attempt immediate push delivery for a user's active subscriptions.
 * Non-blocking: never throws to callers.
 * @param {number} userId
 * @param {Record<string, unknown>} payload
 * @returns {Promise<{ sent: number, attempted: number }>}
 */
export async function sendImmediatePushToUser(userId, payload) {
  try {
    const subscriptionResult = await pool.query(
      `SELECT endpoint, p256dh_key, auth_key
       FROM push_subscriptions
       WHERE user_id = $1`,
      [userId]
    );

    let sent = 0;
    for (const subscription of subscriptionResult.rows) {
      const sendResult = await sendPushNotification(
        {
          endpoint: subscription.endpoint,
          keys: {
            p256dh: subscription.p256dh_key,
            auth: subscription.auth_key,
          },
        },
        payload
      );

      if (sendResult.sent) {
        sent += 1;
      }

      if (!sendResult.sent && sendResult.classification === 'invalid-subscription') {
        await pool.query(
          'DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2',
          [userId, subscription.endpoint]
        );
      }
    }

    return { sent, attempted: subscriptionResult.rows.length };
  } catch (error) {
    console.error('[notificationService] push delivery failed:', error.message);
    return { sent: 0, attempted: 0 };
  }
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

/**
 * Save or update a push subscription for the current user.
 * @param {number} userId
 * @param {{ endpoint: string, keys: { p256dh: string, auth: string }}} subscription
 * @returns {Promise<object>}
 */
export async function upsertPushSubscription(userId, subscription) {
  const endpoint = subscription?.endpoint;
  const p256dh = subscription?.keys?.p256dh;
  const auth = subscription?.keys?.auth;

  if (!endpoint || !p256dh || !auth) {
    const err = new Error('Invalid push subscription payload');
    err.statusCode = 400;
    throw err;
  }

  const result = await pool.query(
    `INSERT INTO push_subscriptions (user_id, endpoint, p256dh_key, auth_key)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, endpoint)
     DO UPDATE
       SET p256dh_key = EXCLUDED.p256dh_key,
           auth_key = EXCLUDED.auth_key,
           updated_at = CURRENT_TIMESTAMP
     RETURNING id, user_id, endpoint, created_at, updated_at`,
    [userId, endpoint, p256dh, auth]
  );

  return result.rows[0];
}

/**
 * List push subscriptions for the current user.
 * @param {number} userId
 * @returns {Promise<object[]>}
 */
export async function listPushSubscriptions(userId) {
  const result = await pool.query(
    `SELECT id, user_id, endpoint, created_at, updated_at
     FROM push_subscriptions
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId]
  );
  return result.rows;
}

/**
 * Delete a user's push subscription by endpoint.
 * @param {number} userId
 * @param {string} endpoint
 * @returns {Promise<boolean>}
 */
export async function deletePushSubscription(userId, endpoint) {
  const result = await pool.query(
    `DELETE FROM push_subscriptions
     WHERE user_id = $1 AND endpoint = $2`,
    [userId, endpoint]
  );
  return result.rowCount > 0;
}
