import pool from '../config/database.js';
import {
  createCalendarEvent,
  deleteCalendarEvent,
  updateCalendarEvent,
  checkConflicts,
} from './calendarService.js';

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
 * Checks for calendar conflicts and returns them in response.
 * @param {number} activityId
 * @param {string|Date} proposedTime
 * @param {number} userId
 * @returns {Promise<object>} { schedule, conflicts: [] }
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

    // Check for calendar conflicts (non-blocking, soft warning)
    let conflicts = [];
    try {
      if (endTime) {
        conflicts = await checkConflicts(userId, proposedTime, endTime);
      }
    } catch (error) {
      // Gracefully handle calendar check failure (e.g., no calendar connected)
      console.warn('[proposeSchedule] Calendar conflict check failed:', error.message);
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
    return { schedule, conflicts };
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
 * Creates calendar events in both users' Google Calendars.
 * @param {number} scheduleId
 * @param {number} userId
 * @returns {Promise<object>} the updated scheduled_activities row
 */
export async function confirmSchedule(scheduleId, userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await client.query(
      `SELECT sa.*, a.title, a.description, a.address
       FROM scheduled_activities sa
       JOIN activities a ON a.id = sa.activity_id
       WHERE sa.id = $1`,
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

    // Update schedule status
    const result = await client.query(
      `UPDATE scheduled_activities
       SET status = 'Confirmed',
           confirmed_by_user_id = $1,
           confirmed_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2
       RETURNING *`,
      [userId, scheduleId]
    );

    const updatedSchedule = result.rows[0];

    // Create calendar events for both users
    try {
      // Create event for proposer
      const proposerEvent = await createCalendarEvent(schedule.proposed_by_user_id, {
        title: schedule.title,
        description: schedule.description,
        startTime: schedule.proposed_time,
        endTime: schedule.end_time,
        address: schedule.address,
      });

      // Create event for partner (confirming user)
      const partnerEvent = await createCalendarEvent(userId, {
        title: schedule.title,
        description: schedule.description,
        startTime: schedule.proposed_time,
        endTime: schedule.end_time,
        address: schedule.address,
      });

      // Store event IDs
      await client.query(
        `UPDATE scheduled_activities
         SET proposer_calendar_event_id = $1,
             partner_calendar_event_id = $2
         WHERE id = $3`,
        [proposerEvent.id, partnerEvent.id, scheduleId]
      );
    } catch (calErr) {
      // Calendar sync failed, but don't block the confirmation
      console.error('[confirmSchedule] Calendar sync failed:', calErr.message);
      // Continue without throwing - schedule is still confirmed
    }

    await client.query('COMMIT');
    return updatedSchedule;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Decline a proposed schedule.
 * The declining user must NOT be the one who proposed it.
 * Sets the schedule status to 'Cancelled' and restores the activity to 'ReadyForSchedule'.
 * @param {number} scheduleId
 * @param {number} userId
 * @returns {Promise<object>} the updated scheduled_activities row
 */
export async function declineSchedule(scheduleId, userId) {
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

    if (schedule.proposed_by_user_id === userId) {
      const err = new Error('You cannot decline your own proposal');
      err.statusCode = 403;
      throw err;
    }

    // Update the schedule to Cancelled status.
    const result = await client.query(
      `UPDATE scheduled_activities
       SET status = 'Cancelled',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [scheduleId]
    );

    // Restore the activity to ReadyForSchedule status.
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
 * Cancel a scheduled activity.
 * Sets the schedule status to 'Cancelled' and restores the parent activity
 * to 'ReadyForSchedule'.
 * Deletes calendar events from both users' Google Calendars.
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

    // Delete calendar events if they exist
    try {
      if (schedule.proposer_calendar_event_id && schedule.proposed_by_user_id) {
        await deleteCalendarEvent(schedule.proposed_by_user_id, schedule.proposer_calendar_event_id);
      }
      if (schedule.partner_calendar_event_id && schedule.confirmed_by_user_id) {
        await deleteCalendarEvent(schedule.confirmed_by_user_id, schedule.partner_calendar_event_id);
      }
    } catch (calErr) {
      // Calendar deletion failed, but don't block the cancellation
      console.error('[cancelSchedule] Calendar deletion failed:', calErr.message);
      // Continue without throwing
    }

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

    // Grace period in minutes (activities complete 15 min after end time)
    const GRACE_PERIOD_MINUTES = 15;

    // Find all confirmed schedules where end_time + grace period has passed
    const dueResult = await client.query(
      `SELECT sa.id, sa.activity_id, sa.proposed_by_user_id, sa.confirmed_by_user_id,
              sa.proposer_calendar_event_id, sa.partner_calendar_event_id, a.title
       FROM scheduled_activities sa
       JOIN activities a ON a.id = sa.activity_id
       WHERE sa.status = 'Confirmed'
         AND COALESCE(sa.end_time, sa.proposed_time) + INTERVAL '${GRACE_PERIOD_MINUTES} minutes' <= NOW()`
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

      // Update calendar events to show "Done"
      try {
        if (row.proposer_calendar_event_id && row.proposed_by_user_id) {
          await updateCalendarEvent(row.proposed_by_user_id, row.proposer_calendar_event_id, {
            summary: `Tandem: ${row.title} ✅`,
          });
        }
        if (row.partner_calendar_event_id && row.confirmed_by_user_id) {
          await updateCalendarEvent(row.confirmed_by_user_id, row.partner_calendar_event_id, {
            summary: `Tandem: ${row.title} ✅`,
          });
        }
      } catch (calErr) {
        // Calendar update failed, but don't block completion
        console.error('[autoCompleteSchedules] Calendar update failed:', calErr.message);
        // Continue without throwing
      }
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
