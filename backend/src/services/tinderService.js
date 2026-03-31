// backend/src/services/tinderService.js
import pool from '../config/database.js';

/**
 * Create a new Tinder session with filters.
 * Populates session_activities with up to 20 matching activities.
 * @param {number} userId
 * @param {{ tags?: string[], effort_level?: string, location_type?: string, max_distance?: number }} filters
 * @returns {Promise<object>} session with activities array
 */
export async function createSession(userId, filters = {}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sessionResult = await client.query(
      `INSERT INTO tinder_sessions (created_by_user_id, status, filters)
       VALUES ($1, 'Waiting', $2)
       RETURNING *`,
      [userId, JSON.stringify(filters)]
    );
    const session = sessionResult.rows[0];

    // Build query for matching activities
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

    let tagJoin = '';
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
              a.distance_miles, a.duration_minutes, a.tags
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

    // Insert activities into session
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

  await pool.query(
    `UPDATE tinder_sessions SET status = 'Active', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
    [sessionId]
  );
  session.status = 'Active';

  // Fetch session activities with details
  const activitiesResult = await pool.query(
    `SELECT a.id, a.title, a.description, a.effort_level, a.location_type,
            a.distance_miles, a.duration_minutes,
            tsa.id AS tsa_id, tsa.round, tsa.user1_vote, tsa.user2_vote
     FROM tinder_session_activities tsa
     JOIN activities a ON a.id = tsa.activity_id
     WHERE tsa.session_id = $1
     ORDER BY tsa.id`,
    [sessionId]
  );

  session.activities = activitiesResult.rows;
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
     WHERE session_id = $2 AND activity_id = $3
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

  const activitiesResult = await pool.query(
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
     WHERE session_id = $2 AND activity_id = $3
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
    const winnerResult = await client.query(
      `SELECT tsa.*, a.title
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
 * Get the most recent active/waiting session (for auto-joining).
 * @returns {Promise<object|null>}
 */
export async function getActiveSession() {
  const result = await pool.query(
    `SELECT * FROM tinder_sessions
     WHERE status IN ('Waiting', 'Active')
     ORDER BY created_at DESC
     LIMIT 1`
  );
  return result.rows[0] || null;
}
