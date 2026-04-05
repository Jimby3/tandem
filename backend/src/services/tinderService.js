// backend/src/services/tinderService.js
import pool from '../config/database.js';
import { syncAndFilter } from './plexService.js';

/**
 * Create a new Tinder session with filters.
 * Populates session_activities with up to 20 matching activities.
 * @param {number} userId
 * @param {{ tags?: string[], effort_level?: string, location_type?: string, max_distance?: number }} filters
 * @returns {Promise<object>} session with activities array
 */
export async function createSession(userId, filters = {}, sessionType = 'activity') {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sessionResult = await client.query(
      `INSERT INTO tinder_sessions (created_by_user_id, status, filters, session_type)
       VALUES ($1, 'Waiting', $2, $3)
       RETURNING *`,
      [userId, JSON.stringify(filters), sessionType]
    );
    const session = sessionResult.rows[0];

    if (sessionType === 'watch') {
      const watchItems = await syncAndFilter(filters);
      for (const item of watchItems) {
        await client.query(
          `INSERT INTO tinder_session_activities (session_id, watch_item_id, round)
           VALUES ($1, $2, 1)`,
          [session.id, item.id]
        );
      }
      await client.query('COMMIT');
      session.activities = watchItems;
      return session;
    }

    // ── Activity session (existing logic) ────────────────────────────────────
    const params = [userId];
    const conditions = [
      `(a.privacy = 'Shared' OR a.created_by_user_id = $1)`,
      `a.status NOT IN ('Archived', 'Scheduled')`,
    ];

    if (filters.effort_level) {
      params.push(filters.effort_level);
      conditions.push(`a.effort_level = $${params.length}`);
    }

    if (filters.location_type) {
      params.push(filters.location_type);
      conditions.push(`a.location_type = $${params.length}`);
    }

    if (filters.max_distance != null) {
      params.push(filters.max_distance);
      conditions.push(`(a.distance_miles IS NULL OR a.distance_miles <= $${params.length})`);
    }

    if (filters.tags && filters.tags.length > 0) {
      params.push(filters.tags);
      conditions.push(
        `a.id IN (
           SELECT at2.activity_id
           FROM activity_tags at2
           JOIN tags t2 ON t2.id = at2.tag_id
           WHERE t2.name = ANY($${params.length}::text[])
         )`
      );
    }

    const where = conditions.map((c) => `(${c})`).join(' AND ');
    const activitiesResult = await client.query(
      `SELECT a.id, a.title, a.description, a.effort_level, a.location_type,
              a.distance_miles, a.duration_minutes,
              COALESCE(tag_agg.tags, '[]'::json) AS tags
       FROM activities a
       LEFT JOIN (
         SELECT activity_id, COALESCE(json_agg(t.name ORDER BY t.name), '[]'::json) AS tags
         FROM activity_tags at_sub JOIN tags t ON t.id = at_sub.tag_id
         GROUP BY activity_id
       ) tag_agg ON tag_agg.activity_id = a.id
       WHERE ${where}
       ORDER BY RANDOM()
       LIMIT 20`,
      params
    );

    for (let i = 0; i < activitiesResult.rows.length; i++) {
      await client.query(
        `INSERT INTO tinder_session_activities (session_id, activity_id, round)
         VALUES ($1, $2, 1)`,
        [session.id, activitiesResult.rows[i].id]
      );
    }

    await client.query('COMMIT');
    session.activities = activitiesResult.rows;
    return session;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Join an existing Tinder session (sets status to Active).
 * @param {number} sessionId
 * @param {number} userId
 * @returns {Promise<object>} session with activities
 */
export async function joinSession(sessionId, userId) {
  const sessionResult = await pool.query(
    'SELECT * FROM tinder_sessions WHERE id = $1',
    [sessionId]
  );
  if (sessionResult.rows.length === 0) {
    const err = new Error('Session not found');
    err.statusCode = 404;
    throw err;
  }

  const session = sessionResult.rows[0];
  if (session.status !== 'Waiting') {
    const err = new Error('Session is no longer available to join');
    err.statusCode = 400;
    throw err;
  }

  if (session.created_by_user_id === userId) {
    const err = new Error('Cannot join your own session');
    err.statusCode = 400;
    throw err;
  }

  await pool.query(
    `UPDATE tinder_sessions SET status = 'Active', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
    [sessionId]
  );
  session.status = 'Active';

  // Fetch session activities with details
  let joinActivitiesResult;
  if (session.session_type === 'watch') {
    joinActivitiesResult = await pool.query(
      `SELECT wi.id, wi.title, wi.summary AS description, wi.type, wi.genres,
              wi.duration_minutes, wi.poster_url, wi.year,
              tsa.id AS tsa_id, tsa.round, tsa.user1_vote, tsa.user2_vote
       FROM tinder_session_activities tsa
       JOIN watch_items wi ON wi.id = tsa.watch_item_id
       WHERE tsa.session_id = $1
       ORDER BY tsa.id`,
      [sessionId]
    );
  } else {
    joinActivitiesResult = await pool.query(
      `SELECT a.id, a.title, a.description, a.effort_level, a.location_type,
              a.distance_miles, a.duration_minutes,
              tsa.id AS tsa_id, tsa.round, tsa.user1_vote, tsa.user2_vote
       FROM tinder_session_activities tsa
       JOIN activities a ON a.id = tsa.activity_id
       WHERE tsa.session_id = $1
       ORDER BY tsa.id`,
      [sessionId]
    );
  }
  session.activities = joinActivitiesResult.rows;
  return session;
}

/**
 * Record a vote for an activity in a session.
 * user1 = session creator, user2 = joiner. OR logic: either "yes" advances it.
 * @param {number} sessionId
 * @param {number} activityId
 * @param {number} userId
 * @param {'yes'|'no'} vote
 * @returns {Promise<{ vote: object, advanced: boolean }>}
 */
export async function castVote(sessionId, activityId, userId, vote) {
  const sessionResult = await pool.query(
    'SELECT * FROM tinder_sessions WHERE id = $1',
    [sessionId]
  );
  if (sessionResult.rows.length === 0) {
    const err = new Error('Session not found');
    err.statusCode = 404;
    throw err;
  }

  const session = sessionResult.rows[0];
  const isCreator = session.created_by_user_id === userId;
  const voteColumn = isCreator ? 'user1_vote' : 'user2_vote';

  const updateResult = await pool.query(
    `UPDATE tinder_session_activities
     SET ${voteColumn} = $1
     WHERE session_id = $2 AND COALESCE(activity_id, watch_item_id) = $3
     RETURNING *`,
    [vote, sessionId, activityId]
  );

  if (updateResult.rows.length === 0) {
    const err = new Error('Activity not in this session');
    err.statusCode = 404;
    throw err;
  }

  const row = updateResult.rows[0];
  // OR logic: if either person voted yes, it advances
  const advanced = row.user1_vote === 'yes' || row.user2_vote === 'yes';

  return { vote: row, advanced };
}

/**
 * Get the current state of a session including all activity votes.
 * @param {number} sessionId
 * @returns {Promise<object>}
 */
export async function getSession(sessionId) {
  const sessionResult = await pool.query(
    'SELECT * FROM tinder_sessions WHERE id = $1',
    [sessionId]
  );
  if (sessionResult.rows.length === 0) {
    const err = new Error('Session not found');
    err.statusCode = 404;
    throw err;
  }

  const session = sessionResult.rows[0];

  let activitiesResult;
  if (session.session_type === 'watch') {
    activitiesResult = await pool.query(
      `SELECT wi.id, wi.title, wi.summary AS description, wi.type, wi.genres,
              wi.duration_minutes, wi.poster_url, wi.year,
              tsa.id AS tsa_id, tsa.round, tsa.user1_vote, tsa.user2_vote, tsa.final_score
       FROM tinder_session_activities tsa
       JOIN watch_items wi ON wi.id = tsa.watch_item_id
       WHERE tsa.session_id = $1
       ORDER BY tsa.id`,
      [sessionId]
    );
  } else {
    activitiesResult = await pool.query(
      `SELECT a.id, a.title, a.description, a.effort_level, a.location_type,
              a.distance_miles, a.duration_minutes,
              tsa.id AS tsa_id, tsa.round, tsa.user1_vote, tsa.user2_vote, tsa.final_score,
              (
                SELECT COALESCE(json_agg(t.name ORDER BY t.name), '[]'::json)
                FROM activity_tags at_sub JOIN tags t ON t.id = at_sub.tag_id
                WHERE at_sub.activity_id = a.id
              ) AS tags
       FROM tinder_session_activities tsa
       JOIN activities a ON a.id = tsa.activity_id
       WHERE tsa.session_id = $1
       ORDER BY tsa.id`,
      [sessionId]
    );
  }
  session.activities = activitiesResult.rows;
  return session;
}

/**
 * Submit a final score for an activity in a session (used during finalist voting).
 * @param {number} sessionId
 * @param {number} activityId
 * @param {number} score 1-100
 * @returns {Promise<object>}
 */
export async function submitFinalScore(sessionId, activityId, score) {
  const result = await pool.query(
    `UPDATE tinder_session_activities
     SET final_score = COALESCE(final_score, 0) + $1
     WHERE session_id = $2 AND COALESCE(activity_id, watch_item_id) = $3
     RETURNING *`,
    [score, sessionId, activityId]
  );
  if (result.rows.length === 0) {
    const err = new Error('Activity not in session');
    err.statusCode = 404;
    throw err;
  }
  return result.rows[0];
}

/**
 * Complete a session — picks the winner (highest final_score among advanced activities).
 * @param {number} sessionId
 * @returns {Promise<object>} session with winner
 */
export async function completeSession(sessionId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE tinder_sessions SET status = 'Complete', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [sessionId]
    );

    // Get the winner (highest final_score among activities where either voted yes)
    const sessionForWinner = await client.query('SELECT session_type FROM tinder_sessions WHERE id = $1', [sessionId]);
    const isWatch = sessionForWinner.rows[0]?.session_type === 'watch';

    const winnerResult = await client.query(
      isWatch
        ? `SELECT tsa.*, wi.title
           FROM tinder_session_activities tsa
           JOIN watch_items wi ON wi.id = tsa.watch_item_id
           WHERE tsa.session_id = $1
             AND (tsa.user1_vote = 'yes' OR tsa.user2_vote = 'yes')
           ORDER BY tsa.final_score DESC NULLS LAST
           LIMIT 1`
        : `SELECT tsa.*, a.title
           FROM tinder_session_activities tsa
           JOIN activities a ON a.id = tsa.activity_id
           WHERE tsa.session_id = $1
             AND (tsa.user1_vote = 'yes' OR tsa.user2_vote = 'yes')
           ORDER BY tsa.final_score DESC NULLS LAST
           LIMIT 1`,
      [sessionId]
    );

    await client.query('COMMIT');

    const session = await getSession(sessionId);
    session.winner = winnerResult.rows[0] || null;
    return session;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Cancel a session (sets status to 'Cancelled'). Only the creator can cancel.
 * @param {number} sessionId
 * @param {number} userId
 */
export async function cancelSession(sessionId, userId) {
  const result = await pool.query(
    'SELECT * FROM tinder_sessions WHERE id = $1',
    [sessionId]
  );
  if (result.rows.length === 0) {
    const err = new Error('Session not found');
    err.statusCode = 404;
    throw err;
  }
  const session = result.rows[0];
  if (session.created_by_user_id !== userId) {
    const err = new Error('Only the creator can cancel a session');
    err.statusCode = 403;
    throw err;
  }
  await pool.query(
    `UPDATE tinder_sessions SET status = 'Cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
    [sessionId]
  );
}

/**
 * Mark the current user as done swiping. If both users are done, transition to Finalists.
 * @param {number} sessionId
 * @param {number} userId
 * @returns {Promise<{ session: object, bothDone: boolean }>}
 */
export async function markDoneSwiping(sessionId, userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sessionResult = await client.query(
      'SELECT * FROM tinder_sessions WHERE id = $1 FOR UPDATE',
      [sessionId]
    );
    const session = sessionResult.rows[0];
    if (!session) {
      const err = new Error('Session not found');
      err.statusCode = 404;
      throw err;
    }
    if (session.status !== 'Active') {
      const err = new Error('Session is not in swiping phase');
      err.statusCode = 400;
      throw err;
    }

    const isCreator = session.created_by_user_id === userId;
    const doneColumn = isCreator ? 'user1_done_swiping' : 'user2_done_swiping';

    await client.query(
      `UPDATE tinder_sessions SET ${doneColumn} = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [sessionId]
    );

    const updatedResult = await client.query(
      'SELECT * FROM tinder_sessions WHERE id = $1',
      [sessionId]
    );
    const updated = updatedResult.rows[0];
    const bothDone = updated.user1_done_swiping && updated.user2_done_swiping;

    if (bothDone) {
      await client.query(
        `UPDATE tinder_sessions SET status = 'Finalists', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
        [sessionId]
      );
    }

    await client.query('COMMIT');
    const fullSession = await getSession(sessionId);
    return { session: fullSession, bothDone };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Start the tournament. Builds a sequential-elimination queue from finalists.
 * @param {number} sessionId
 * @returns {Promise<object>} updated session with tournament_state
 */
export async function startTournament(sessionId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sessionResult = await client.query(
      'SELECT * FROM tinder_sessions WHERE id = $1 FOR UPDATE',
      [sessionId]
    );
    const session = sessionResult.rows[0];
    if (!session || session.status !== 'Finalists') {
      const err = new Error('Session is not in Finalists phase');
      err.statusCode = 400;
      throw err;
    }

    const finalistsResult = await client.query(
      `SELECT COALESCE(tsa.activity_id, tsa.watch_item_id) AS item_id
       FROM tinder_session_activities tsa
       WHERE tsa.session_id = $1
         AND (tsa.user1_vote = 'yes' OR tsa.user2_vote = 'yes')
       ORDER BY RANDOM()`,
      [sessionId]
    );
    const ids = finalistsResult.rows.map((r) => r.item_id);

    if (ids.length === 0) {
      // No finalists — just complete with no winner
      const state = {
        queue: [],
        next_round: [],
        current: [],
        user1_vote: null,
        user2_vote: null,
        winner_id: null,
      };
      await client.query(
        `UPDATE tinder_sessions SET status = 'Complete', tournament_state = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [JSON.stringify(state), sessionId]
      );
      await client.query('COMMIT');
      return getSession(sessionId);
    }

    let newStatus;
    let state;

    if (ids.length === 1) {
      state = {
        queue: [],
        next_round: [],
        current: [],
        user1_vote: null,
        user2_vote: null,
        winner_id: ids[0],
      };
      newStatus = 'Complete';
    } else {
      state = {
        queue: ids.slice(2),
        next_round: [],
        current: [ids[0], ids[1]],
        user1_vote: null,
        user2_vote: null,
        winner_id: null,
      };
      newStatus = 'Tournament';
    }

    await client.query(
      `UPDATE tinder_sessions SET status = $1, tournament_state = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
      [newStatus, JSON.stringify(state), sessionId]
    );

    await client.query('COMMIT');
    return getSession(sessionId);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Cast a vote in the current tournament matchup.
 * If both voted the same, that pick advances. If split, both activities survive to next round.
 * @param {number} sessionId
 * @param {number} userId
 * @param {number} activityId - the activity they are voting for
 * @returns {Promise<{ session: object, split: boolean, advanced: boolean, complete: boolean }>}
 */
export async function castTournamentVote(sessionId, userId, activityId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sessionResult = await client.query(
      'SELECT * FROM tinder_sessions WHERE id = $1 FOR UPDATE',
      [sessionId]
    );
    const session = sessionResult.rows[0];
    if (!session || session.status !== 'Tournament') {
      const err = new Error('Session is not in tournament phase');
      err.statusCode = 400;
      throw err;
    }

    const state = session.tournament_state;

    if (!state.current.includes(activityId)) {
      const err = new Error('Activity is not in the current matchup');
      err.statusCode = 400;
      throw err;
    }

    const isCreator = session.created_by_user_id === userId;
    const voteKey = isCreator ? 'user1_vote' : 'user2_vote';
    state[voteKey] = activityId;

    let split = false;
    let advanced = false;
    let complete = false;

    const bothVoted = state.user1_vote !== null && state.user2_vote !== null;

    if (bothVoted) {
      advanced = true;
      const [left, right] = state.current;
      if (state.user1_vote === state.user2_vote) {
        state.next_round = [...(state.next_round || []), state.user1_vote];
      } else {
        split = true;
        state.next_round = [...(state.next_round || []), left, right];
      }

      state.user1_vote = null;
      state.user2_vote = null;

      if (state.queue.length >= 2) {
        state.current = [state.queue[0], state.queue[1]];
        state.queue = state.queue.slice(2);
        await client.query(
          `UPDATE tinder_sessions SET tournament_state = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
          [JSON.stringify(state), sessionId]
        );
      } else {
        if (state.queue.length === 1) {
          state.next_round = [...(state.next_round || []), state.queue[0]];
          state.queue = [];
        }

        const dedupedNextRound = [];
        for (const id of state.next_round || []) {
          if (!dedupedNextRound.includes(id)) {
            dedupedNextRound.push(id);
          }
        }

        if (dedupedNextRound.length <= 1) {
          complete = true;
          state.winner_id = dedupedNextRound[0] || null;
          state.current = [];
          state.queue = [];
          state.next_round = [];

          await client.query(
            `UPDATE tinder_sessions SET status = 'Complete', tournament_state = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
            [JSON.stringify(state), sessionId]
          );
        } else {
          state.current = [dedupedNextRound[0], dedupedNextRound[1]];
          state.queue = dedupedNextRound.slice(2);
          state.next_round = [];

          await client.query(
            `UPDATE tinder_sessions SET tournament_state = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
            [JSON.stringify(state), sessionId]
          );
        }
      }
    } else {
      await client.query(
        `UPDATE tinder_sessions SET tournament_state = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [JSON.stringify(state), sessionId]
      );
    }

    await client.query('COMMIT');
    const fullSession = await getSession(sessionId);
    return { session: fullSession, split, advanced, complete };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Get the most recent active/waiting session with full activity details.
 * @returns {Promise<object|null>}
 */
export async function getActiveSession() {
  const result = await pool.query(
    `SELECT * FROM tinder_sessions
     WHERE status IN ('Waiting', 'Active', 'Finalists', 'Tournament')
     ORDER BY created_at DESC
     LIMIT 1`
  );
  if (!result.rows[0]) return null;
  return getSession(result.rows[0].id);
}
