import pool from '../config/database.js';

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Fetch tags for a single activity and return them as an array of name strings.
 * @param {import('pg').Pool|import('pg').PoolClient} db
 * @param {number} activityId
 * @returns {Promise<string[]>}
 */
async function fetchTagsForActivity(db, activityId) {
  const result = await db.query(
    `SELECT t.name
     FROM tags t
     JOIN activity_tags at ON at.tag_id = t.id
     WHERE at.activity_id = $1
     ORDER BY t.name`,
    [activityId]
  );
  return result.rows.map((r) => r.name);
}

// ── Service functions ─────────────────────────────────────────────────────────

/**
 * Propose a new schedule for an activity.
 * Calculates end_time from duration_minutes if available.
 * Sets activity status to 'Scheduled'.
 * @param {number} activityId
 * @param {string|Date} proposedTime
 * @param {number} userId
 * @returns {Promise<object>} the inserted scheduled_activities row
 */
export async function proposeSchedule(activityId, proposedTime, userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Look up the activity's duration_minutes.
    const actResult = await client.query(
      'SELECT duration_minutes FROM activities WHERE id = $1',
      [activityId]
    );
    if (actResult.rows.length === 0) {
      const err = new Error('Activity not found');
      err.statusCode = 404;
      throw err;
    }

    const { duration_minutes } = actResult.rows[0];

    // Calculate end_time if duration is available.
    let endTime = null;
    if (duration_minutes != null) {
      endTime = new Date(new Date(proposedTime).getTime() + duration_minutes * 60 * 1000);
    }

    // Insert scheduled_activities record.
    const insertResult = await client.query(
      `INSERT INTO scheduled_activities
         (activity_id, proposed_by_user_id, proposed_time, end_time, status)
       VALUES ($1, $2, $3, $4, 'Pending')
       RETURNING *`,
      [activityId, userId, proposedTime, endTime]
    );

    const schedule = insertResult.rows[0];

    // Update the activity status to 'Scheduled'.
    await client.query(
      `UPDATE activities
       SET status = 'Scheduled', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [activityId]
    );

    await client.query('COMMIT');
    return schedule;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Confirm a proposed schedule.
 * The confirming user must NOT be the one who proposed it.
 * @param {number} scheduleId
 * @param {number} userId
 * @returns {Promise<object>} the updated scheduled_activities row
 */
export async function confirmSchedule(scheduleId, userId) {
  const existing = await pool.query(
    'SELECT * FROM scheduled_activities WHERE id = $1',
    [scheduleId]
  );

  if (existing.rows.length === 0) {
    const err = new Error('Scheduled activity not found');
    err.statusCode = 404;
    throw err;
  }

  const schedule = existing.rows[0];

  if (schedule.proposed_by_user_id === userId) {
    const err = new Error('You cannot confirm your own proposal');
    err.statusCode = 403;
    throw err;
  }

  const result = await pool.query(
    `UPDATE scheduled_activities
     SET status = 'Confirmed',
         confirmed_by_user_id = $1,
         confirmed_at = CURRENT_TIMESTAMP,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $2
     RETURNING *`,
    [userId, scheduleId]
  );

  return result.rows[0];
}

/**
 * Cancel a scheduled activity.
 * Sets the schedule status to 'Cancelled' and restores the parent activity
 * to 'ReadyForSchedule'.
 * @param {number} scheduleId
 * @param {number} userId
 * @returns {Promise<object>} the updated scheduled_activities row
 */
export async function cancelSchedule(scheduleId, userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await client.query(
      'SELECT * FROM scheduled_activities WHERE id = $1',
      [scheduleId]
    );

    if (existing.rows.length === 0) {
      const err = new Error('Scheduled activity not found');
      err.statusCode = 404;
      throw err;
    }

    const schedule = existing.rows[0];

    // Mark the schedule as Cancelled.
    const result = await client.query(
      `UPDATE scheduled_activities
       SET status = 'Cancelled', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [scheduleId]
    );

    // Restore the parent activity to ReadyForSchedule.
    await client.query(
      `UPDATE activities
       SET status = 'ReadyForSchedule', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [schedule.activity_id]
    );

    await client.query('COMMIT');
    return result.rows[0];
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Return all Pending + Confirmed scheduled activities with activity details and tags.
 * Visibility: Shared activities or user's own private activities.
 * Sorted by proposed_time ASC (upcoming first).
 * @param {number} userId
 * @returns {Promise<object[]>}
 */
export async function getScheduledActivities(userId) {
  const result = await pool.query(
    `SELECT
       sa.*,
       a.title,
       a.description,
       a.effort_level,
       a.location_type,
       a.distance_miles,
       a.duration_minutes,
       a.address,
       a.privacy,
       a.is_repeatable,
       a.links,
       a.created_by_user_id,
       (
         SELECT COALESCE(json_agg(t.name ORDER BY t.name), '[]'::json)
         FROM activity_tags at_sub
         JOIN tags t ON t.id = at_sub.tag_id
         WHERE at_sub.activity_id = a.id
       ) AS tags
     FROM scheduled_activities sa
     JOIN activities a ON a.id = sa.activity_id
     WHERE sa.status IN ('Pending', 'Confirmed')
       AND (a.privacy = 'Shared' OR a.created_by_user_id = $1)
     ORDER BY sa.proposed_time ASC`,
    [userId]
  );
  return result.rows;
}

/**
 * Return scheduled activities where status = 'Pending' AND
 * proposed_by_user_id != userId — i.e. proposals waiting for THIS user to accept.
 * @param {number} userId
 * @returns {Promise<object[]>}
 */
export async function getPendingConfirmations(userId) {
  const result = await pool.query(
    `SELECT
       sa.*,
       a.title,
       a.description,
       a.effort_level,
       a.location_type,
       a.distance_miles,
       a.duration_minutes,
       a.address,
       a.privacy,
       a.is_repeatable,
       a.links,
       a.created_by_user_id,
       (
         SELECT COALESCE(json_agg(t.name ORDER BY t.name), '[]'::json)
         FROM activity_tags at_sub
         JOIN tags t ON t.id = at_sub.tag_id
         WHERE at_sub.activity_id = a.id
       ) AS tags
     FROM scheduled_activities sa
     JOIN activities a ON a.id = sa.activity_id
     WHERE sa.status = 'Pending'
       AND sa.proposed_by_user_id != $1
     ORDER BY sa.proposed_time ASC`,
    [userId]
  );
  return result.rows;
}

/**
 * Return the single next confirmed scheduled activity (for countdown widget).
 * proposed_time must be in the future and status must be 'Confirmed'.
 * @returns {Promise<object|null>}
 */
export async function getNextUpcoming() {
  const result = await pool.query(
    `SELECT
       sa.*,
       a.title,
       a.description,
       a.effort_level,
       a.location_type,
       a.distance_miles,
       a.duration_minutes,
       a.address,
       a.privacy,
       a.is_repeatable,
       a.links,
       a.created_by_user_id,
       (
         SELECT COALESCE(json_agg(t.name ORDER BY t.name), '[]'::json)
         FROM activity_tags at_sub
         JOIN tags t ON t.id = at_sub.tag_id
         WHERE at_sub.activity_id = a.id
       ) AS tags
     FROM scheduled_activities sa
     JOIN activities a ON a.id = sa.activity_id
     WHERE sa.status = 'Confirmed'
       AND sa.proposed_time > NOW()
     ORDER BY sa.proposed_time ASC
     LIMIT 1`
  );
  return result.rows[0] ?? null;
}

/**
 * Auto-complete all confirmed schedules whose time has passed.
 * For each:
 *   - Set schedule status to 'Done'
 *   - Set activity status to 'Done'
 *   - Insert a row into completion_log
 * @returns {Promise<number>} count of auto-completed activities
 */
export async function autoCompleteSchedules() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Find all confirmed schedules where end_time (or proposed_time if no end_time) has passed.
    const dueResult = await client.query(
      `SELECT id, activity_id
       FROM scheduled_activities
       WHERE status = 'Confirmed'
         AND COALESCE(end_time, proposed_time) <= NOW()`
    );

    const due = dueResult.rows;

    for (const row of due) {
      // Mark schedule as Done.
      await client.query(
        `UPDATE scheduled_activities
         SET status = 'Done', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [row.id]
      );

      // Mark activity as Done.
      await client.query(
        `UPDATE activities
         SET status = 'Done', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [row.activity_id]
      );

      // Insert into completion_log.
      await client.query(
        `INSERT INTO completion_log (activity_id, completed_at)
         VALUES ($1, NOW())`,
        [row.activity_id]
      );
    }

    await client.query('COMMIT');
    return due.length;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
