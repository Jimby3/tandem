import pool from '../config/database.js';
import { config } from '../config/env.js';
import {
  createCalendarEvent,
  deleteCalendarEvent,
  updateCalendarEvent,
  checkConflicts,
} from './calendarService.js';
import { createNotification, sendImmediatePushToUser } from './notificationService.js';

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

function getCompletionError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function completeScheduleTransition(client, schedule) {
  const scheduleResult = await client.query(
    `UPDATE scheduled_activities
     SET status = 'Done', updated_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND status = 'Confirmed'
     RETURNING *`,
    [schedule.id]
  );

  if (scheduleResult.rows.length === 0) {
    const current = await client.query(
      `SELECT sa.*, a.status AS activity_status
       FROM scheduled_activities sa
       JOIN activities a ON a.id = sa.activity_id
       WHERE sa.id = $1`,
      [schedule.id]
    );
    if (current.rows.length === 0) {
      throw getCompletionError('Scheduled activity not found', 404);
    }
    if (current.rows[0].status === 'Done') {
      return {
        completed: false,
        schedule: current.rows[0],
        activity: { id: current.rows[0].activity_id, status: current.rows[0].activity_status },
      };
    }
    throw getCompletionError('Schedule must be Confirmed before marking done', 409);
  }

  const updatedSchedule = scheduleResult.rows[0];
  const activityResult = await client.query(
    `UPDATE activities
     SET status = 'Done', updated_at = CURRENT_TIMESTAMP
     WHERE id = $1
     RETURNING id, status`,
    [updatedSchedule.activity_id]
  );

  const completionResult = await client.query(
    `INSERT INTO completion_log (activity_id, completed_at)
     VALUES ($1, NOW())
     RETURNING id, activity_id, completed_at`,
    [updatedSchedule.activity_id]
  );

  try {
    if (schedule.proposer_calendar_event_id && schedule.proposed_by_user_id) {
      await updateCalendarEvent(schedule.proposed_by_user_id, schedule.proposer_calendar_event_id, {
        summary: `${schedule.title} - Done`,
      });
    }
    if (schedule.partner_calendar_event_id && schedule.confirmed_by_user_id) {
      await updateCalendarEvent(schedule.confirmed_by_user_id, schedule.partner_calendar_event_id, {
        summary: `${schedule.title} - Done`,
      });
    }
  } catch (calErr) {
    console.error('[completeScheduleTransition] Calendar update failed:', calErr.message);
  }

  const recipientUserIds = [...new Set([
    schedule.proposed_by_user_id,
    schedule.confirmed_by_user_id,
  ].filter((id) => Number.isInteger(id)))];

  await Promise.all(
    recipientUserIds.map(async (userId) => {
      try {
        await createNotification(userId, {
          type: 'schedule_completed',
          message: `"${schedule.title}" has been completed.`,
          relatedActivityId: updatedSchedule.activity_id,
          relatedScheduleId: updatedSchedule.id,
        });
      } catch (notificationErr) {
        console.error('[completeScheduleTransition] Notification write failed:', notificationErr.message);
      }
    })
  );

  return {
    completed: true,
    schedule: updatedSchedule,
    activity: activityResult.rows[0],
    completionLog: completionResult.rows[0],
    recipientUserIds,
  };
}

async function notifyScheduleEvent({
  recipientUserIds,
  type,
  message,
  relatedActivityId,
  relatedScheduleId,
}) {
  await Promise.all(
    recipientUserIds.map(async (recipientUserId) => {
      try {
        const notification = await createNotification(recipientUserId, {
          type,
          message,
          relatedActivityId,
          relatedScheduleId,
        });

        try {
          await sendImmediatePushToUser(recipientUserId, {
            type,
            message,
            notificationId: notification?.id ?? null,
            relatedActivityId,
            relatedScheduleId,
          });
        } catch (pushErr) {
          console.error('[scheduleService] push send failed:', pushErr.message);
        }
      } catch (notificationErr) {
        console.error('[scheduleService] notification write failed:', notificationErr.message);
      }
    })
  );
}

// ── Service functions ─────────────────────────────────────────────────────────

/**
 * Propose a new schedule for an activity.
 * Calculates end_time from duration_minutes if available.
 * Keeps activity in schedulable state until confirmation.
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
    const normalizedProposedTime = normalizeTimestampInput(proposedTime);
    const durationMs = duration_minutes != null ? duration_minutes * 60 * 1000 : 60 * 60 * 1000;
    const endTime = new Date(new Date(normalizedProposedTime).getTime() + durationMs);

    // Check for calendar conflicts (non-blocking, soft warning)
    let conflicts = [];
    try {
      conflicts = await checkConflicts(userId, normalizedProposedTime, endTime);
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
       [activityId, userId, normalizedProposedTime, endTime]
    );

    const schedule = insertResult.rows[0];
    const partnerResult = await client.query(
      `SELECT id
       FROM users
       WHERE id != $1
       ORDER BY id ASC
       LIMIT 1`,
      [userId]
    );
    const partnerUserId = partnerResult.rows[0]?.id;

    await client.query('COMMIT');

    if (Number.isInteger(partnerUserId)) {
      await notifyScheduleEvent({
        recipientUserIds: [partnerUserId],
        type: 'schedule_proposed',
        message: 'Your partner proposed a schedule.',
        relatedActivityId: activityId,
        relatedScheduleId: schedule.id,
      });
    }

    return { schedule, conflicts };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

function normalizeTimestampInput(input) {
  if (input instanceof Date) return input.toISOString();
  if (typeof input === 'string') {
    const raw = input.trim();
    if (raw && !/(?:[zZ]|[+-]\d{2}:\d{2})$/.test(raw)) {
      return `${raw}Z`;
    }
    return raw;
  }
  return new Date(input).toISOString();
}

/**
 * Edit a pending schedule proposal created by the current user.
 * @param {number} scheduleId
 * @param {number} userId
 * @param {string|Date} proposedTime
 * @returns {Promise<object>} { schedule, conflicts: [] }
 */
export async function editPendingProposal(scheduleId, userId, proposedTime) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existingResult = await client.query(
      `SELECT sa.*, a.duration_minutes
       FROM scheduled_activities sa
       JOIN activities a ON a.id = sa.activity_id
       WHERE sa.id = $1
       FOR UPDATE`,
      [scheduleId]
    );
    if (existingResult.rows.length === 0) {
      const err = new Error('Scheduled activity not found');
      err.statusCode = 404;
      throw err;
    }

    const existing = existingResult.rows[0];
    if (existing.proposed_by_user_id !== userId) {
      const err = new Error('Only the proposer can edit this schedule');
      err.statusCode = 403;
      throw err;
    }
    if (existing.status !== 'Pending') {
      const err = new Error('Only pending schedules can be edited');
      err.statusCode = 409;
      throw err;
    }

    const normalizedProposedTime = normalizeTimestampInput(proposedTime);
    const durationMs = existing.duration_minutes != null ? existing.duration_minutes * 60 * 1000 : 60 * 60 * 1000;
    const endTime = new Date(new Date(normalizedProposedTime).getTime() + durationMs);

    let conflicts = [];
    try {
      conflicts = await checkConflicts(userId, normalizedProposedTime, endTime);
    } catch (error) {
      console.warn('[editPendingProposal] Calendar conflict check failed:', error.message);
    }

    const updateResult = await client.query(
      `UPDATE scheduled_activities
       SET proposed_time = $1,
           end_time = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [normalizedProposedTime, endTime, scheduleId]
    );

    await client.query('COMMIT');
    return { schedule: updateResult.rows[0], conflicts };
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

    if (schedule.status !== 'Pending') {
      await client.query('COMMIT');
      return schedule;
    }

    // Idempotency guard: if event IDs already exist, skip duplicate create calls.
    const hasSyncedEventIds =
      Boolean(schedule.proposer_calendar_event_id) || Boolean(schedule.partner_calendar_event_id);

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

    // Only mark activity as Scheduled after partner confirmation.
    await client.query(
      `UPDATE activities
       SET status = 'Scheduled', updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [schedule.activity_id]
    );

    // Create calendar events for both users
    if (!hasSyncedEventIds) {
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
    }

    await client.query('COMMIT');

    if (Number.isInteger(schedule.proposed_by_user_id)) {
      await notifyScheduleEvent({
        recipientUserIds: [schedule.proposed_by_user_id],
        type: 'schedule_confirmed',
        message: 'Your partner confirmed the schedule.',
        relatedActivityId: schedule.activity_id,
        relatedScheduleId: schedule.id,
      });
    }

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
    if (schedule.proposer_calendar_event_id && schedule.proposed_by_user_id) {
      try {
        await deleteCalendarEvent(schedule.proposed_by_user_id, schedule.proposer_calendar_event_id);
      } catch (calErr) {
        const notFound = calErr?.code === 404 || /not found/i.test(calErr?.message || '');
        if (!notFound) {
          console.error('[cancelSchedule] Calendar deletion failed:', calErr.message);
        }
      }
    }
    if (schedule.partner_calendar_event_id && schedule.confirmed_by_user_id) {
      try {
        await deleteCalendarEvent(schedule.confirmed_by_user_id, schedule.partner_calendar_event_id);
      } catch (calErr) {
        const notFound = calErr?.code === 404 || /not found/i.test(calErr?.message || '');
        if (!notFound) {
          console.error('[cancelSchedule] Calendar deletion failed:', calErr.message);
        }
      }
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

    const recipientUserIds = [...new Set([
      schedule.proposed_by_user_id,
      schedule.confirmed_by_user_id,
    ].filter((id) => Number.isInteger(id) && id !== userId))];

    if (recipientUserIds.length > 0) {
      await notifyScheduleEvent({
        recipientUserIds,
        type: 'schedule_cancelled',
        message: 'A scheduled activity was cancelled.',
        relatedActivityId: schedule.activity_id,
        relatedScheduleId: schedule.id,
      });
    }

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
       sa.proposed_time AS scheduled_for,
       a.title AS activity_title,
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
       u.username AS proposed_by_username,
       (
         SELECT COALESCE(json_agg(t.name ORDER BY t.name), '[]'::json)
         FROM activity_tags at_sub
         JOIN tags t ON t.id = at_sub.tag_id
         WHERE at_sub.activity_id = a.id
        ) AS tags
      FROM scheduled_activities sa
      JOIN activities a ON a.id = sa.activity_id
      JOIN users u ON u.id = sa.proposed_by_user_id
      WHERE sa.status = 'Pending'
        AND sa.proposed_by_user_id != $1
      ORDER BY sa.proposed_time ASC`,
    [userId]
  );
  return result.rows;
}

/**
 * Return pending schedules proposed by the current user.
 * @param {number} userId
 * @returns {Promise<object[]>}
 */
export async function getSentPendingProposals(userId) {
  const result = await pool.query(
    `SELECT
       sa.*,
       sa.proposed_time AS scheduled_for,
       a.title AS activity_title
     FROM scheduled_activities sa
     JOIN activities a ON a.id = sa.activity_id
     WHERE sa.status = 'Pending'
       AND sa.proposed_by_user_id = $1
     ORDER BY sa.proposed_time ASC`,
    [userId]
  );
  return result.rows;
}

/**
 * Return the single next confirmed scheduled activity (for countdown widget).
 * proposed_time must be in the future and status must be 'Confirmed'.
 * @param {number} [userId]
 * @returns {Promise<object|null>}
 */
export async function getNextUpcoming(userId) {
  const scopedWhere =
    typeof userId === 'number'
      ? `AND (a.privacy = 'Shared' OR a.created_by_user_id = $1)`
      : '';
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
        ${scopedWhere}
      ORDER BY sa.proposed_time ASC
      LIMIT 1`,
    typeof userId === 'number' ? [userId] : []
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
    const graceMinutes = Number.isFinite(config.schedule?.graceMinutes)
      ? config.schedule.graceMinutes
      : 15;
    const graceInterval = `${graceMinutes} minutes`;

    // Find all confirmed schedules where end_time + grace period has passed
    const dueResult = await client.query(
      `SELECT sa.id, sa.activity_id, sa.proposed_by_user_id, sa.confirmed_by_user_id,
               sa.proposer_calendar_event_id, sa.partner_calendar_event_id, a.title
        FROM scheduled_activities sa
        JOIN activities a ON a.id = sa.activity_id
        WHERE sa.status = 'Confirmed'
          AND COALESCE(sa.end_time, sa.proposed_time) + INTERVAL '${graceInterval}' <= NOW()
        FOR UPDATE SKIP LOCKED`
    );

    const due = dueResult.rows;
    const completed = [];

    for (const row of due) {
      const result = await completeScheduleTransition(client, row);
      if (result.completed) {
        completed.push({
          scheduleId: result.schedule.id,
          activityId: result.activity.id,
          scheduleStatus: result.schedule.status,
          activityStatus: result.activity.status,
          completedAt: result.completionLog.completed_at,
          recipientUserIds: result.recipientUserIds || [],
          source: 'auto',
        });
      }
    }

    await client.query('COMMIT');
    return { count: completed.length, completed };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Manually mark a confirmed schedule as done.
 * @param {number} scheduleId
 * @param {number} userId
 * @param {Date} [now]
 * @returns {Promise<object>}
 */
export async function markScheduleDone(scheduleId, userId, now = new Date()) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const scheduleResult = await client.query(
      `SELECT sa.id, sa.activity_id, sa.status, sa.proposed_time, sa.proposed_by_user_id,
              sa.confirmed_by_user_id, sa.proposer_calendar_event_id, sa.partner_calendar_event_id,
              a.title
       FROM scheduled_activities sa
       JOIN activities a ON a.id = sa.activity_id
       WHERE sa.id = $1
       FOR UPDATE`,
      [scheduleId]
    );

    if (scheduleResult.rows.length === 0) {
      throw getCompletionError('Scheduled activity not found', 404);
    }

    const schedule = scheduleResult.rows[0];
    if (schedule.status !== 'Confirmed') {
      if (schedule.status === 'Done') {
        await client.query('COMMIT');
        return {
          schedule: scheduleResult.rows[0],
          activity: { id: schedule.activity_id, status: 'Done' },
          completionLog: null,
          completed: false,
        };
      }
      throw getCompletionError('Schedule must be Confirmed before marking done', 409);
    }

    if (new Date(now).getTime() < new Date(schedule.proposed_time).getTime()) {
      throw getCompletionError('Cannot mark schedule done before scheduled start time', 400);
    }

    const result = await completeScheduleTransition(client, schedule, userId);
    await client.query('COMMIT');
    return { ...result, source: 'manual' };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Expire pending proposals where proposed time has passed.
 * Restores linked activity status to ReadyForSchedule.
 * @returns {Promise<number>} count of expired proposals
 */
export async function expireOldProposals() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const dueResult = await client.query(
      `SELECT id, activity_id
       FROM scheduled_activities
       WHERE status = 'Pending'
         AND proposed_time <= NOW()`
    );

    const due = dueResult.rows;

    for (const row of due) {
      await client.query(
        `UPDATE scheduled_activities
         SET status = 'Cancelled', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [row.id]
      );

      await client.query(
        `UPDATE activities
         SET status = 'ReadyForSchedule', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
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
