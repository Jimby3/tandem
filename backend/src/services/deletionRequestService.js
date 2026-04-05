import pool from '../config/database.js';
import { deleteActivity } from './activityService.js';

/**
 * Create a deletion request for an activity.
 * Only non-owners can request deletion. Owners should just delete directly.
 */
export async function createDeletionRequest(activityId, requestedByUserId, reason) {
  const activityResult = await pool.query('SELECT * FROM activities WHERE id = $1', [activityId]);
  if (activityResult.rows.length === 0) {
    const err = new Error('Activity not found');
    err.statusCode = 404;
    throw err;
  }
  const activity = activityResult.rows[0];
  if (activity.created_by_user_id === requestedByUserId) {
    const err = new Error('Owners can delete directly');
    err.statusCode = 400;
    throw err;
  }

  const result = await pool.query(
    `INSERT INTO deletion_requests (activity_id, requested_by_user_id, reason)
     VALUES ($1, $2, $3)
     ON CONFLICT (activity_id, requested_by_user_id)
       DO UPDATE SET reason = EXCLUDED.reason, status = 'pending', created_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [activityId, requestedByUserId, reason ?? null]
  );
  return result.rows[0];
}

/**
 * Get pending deletion requests where the current user is the activity owner.
 */
export async function getPendingForOwner(userId) {
  const result = await pool.query(
    `SELECT dr.*, a.title AS activity_title, u.username AS requested_by_username
     FROM deletion_requests dr
     JOIN activities a ON a.id = dr.activity_id
     JOIN users u ON u.id = dr.requested_by_user_id
     WHERE a.created_by_user_id = $1
       AND dr.status = 'pending'
     ORDER BY dr.created_at DESC`,
    [userId]
  );
  return result.rows;
}

/**
 * Get pending deletion requests created by the current user.
 */
export async function getSentPendingByRequester(userId) {
  const result = await pool.query(
    `SELECT dr.*, a.title AS activity_title
     FROM deletion_requests dr
     JOIN activities a ON a.id = dr.activity_id
     WHERE dr.requested_by_user_id = $1
       AND dr.status = 'pending'
     ORDER BY dr.created_at DESC`,
    [userId]
  );
  return result.rows;
}

/**
 * Approve a deletion request — deletes the activity.
 */
export async function approveDeletionRequest(requestId, userId) {
  const reqResult = await pool.query(
    `SELECT dr.*, a.created_by_user_id
     FROM deletion_requests dr
     JOIN activities a ON a.id = dr.activity_id
     WHERE dr.id = $1`,
    [requestId]
  );
  if (reqResult.rows.length === 0) {
    const err = new Error('Request not found');
    err.statusCode = 404;
    throw err;
  }
  const req = reqResult.rows[0];
  if (req.created_by_user_id !== userId) {
    const err = new Error('Only the activity owner can approve deletion');
    err.statusCode = 403;
    throw err;
  }

  await pool.query(
    `UPDATE deletion_requests SET status = 'approved' WHERE id = $1`,
    [requestId]
  );
  await deleteActivity(req.activity_id, userId);
}

/**
 * Reject a deletion request.
 */
export async function rejectDeletionRequest(requestId, userId) {
  const reqResult = await pool.query(
    `SELECT dr.*, a.created_by_user_id
     FROM deletion_requests dr
     JOIN activities a ON a.id = dr.activity_id
     WHERE dr.id = $1`,
    [requestId]
  );
  if (reqResult.rows.length === 0) {
    const err = new Error('Request not found');
    err.statusCode = 404;
    throw err;
  }
  const req = reqResult.rows[0];
  if (req.created_by_user_id !== userId) {
    const err = new Error('Only the activity owner can reject deletion');
    err.statusCode = 403;
    throw err;
  }

  const result = await pool.query(
    `UPDATE deletion_requests SET status = 'rejected' WHERE id = $1 RETURNING *`,
    [requestId]
  );
  return result.rows[0];
}

/**
 * Cancel a pending deletion request created by the current user.
 */
export async function cancelDeletionRequest(requestId, userId) {
  const reqResult = await pool.query(
    `SELECT * FROM deletion_requests WHERE id = $1`,
    [requestId]
  );
  if (reqResult.rows.length === 0) {
    const err = new Error('Request not found');
    err.statusCode = 404;
    throw err;
  }
  const req = reqResult.rows[0];
  if (req.requested_by_user_id !== userId) {
    const err = new Error('Only the requester can cancel this request');
    err.statusCode = 403;
    throw err;
  }
  if (req.status !== 'pending') {
    const err = new Error('Only pending requests can be cancelled');
    err.statusCode = 409;
    throw err;
  }

  const result = await pool.query(
    `UPDATE deletion_requests
     SET status = 'cancelled'
     WHERE id = $1
     RETURNING *`,
    [requestId]
  );
  return result.rows[0];
}
