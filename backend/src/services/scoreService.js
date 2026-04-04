import pool from '../config/database.js';

/**
 * Upsert a score for a given activity/user pair.
 * After scoring, if both users have scored and the activity is 'ReadyForScoring',
 * automatically transition it to 'ReadyForSchedule'.
 *
 * @param {number} activityId
 * @param {number} userId
 * @param {number} score  — must be 1–100
 * @returns {{ scoreRecord, activity, bothScored }}
 */
export async function scoreActivity(activityId, userId, score) {
  if (!Number.isInteger(score) || score < 1 || score > 100) {
    const err = new Error('Score must be an integer between 1 and 100');
    err.status = 400;
    throw err;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Upsert the score
    const upsertResult = await client.query(
      `INSERT INTO activity_scores (activity_id, user_id, score)
       VALUES ($1, $2, $3)
       ON CONFLICT (activity_id, user_id)
       DO UPDATE SET score = EXCLUDED.score, updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [activityId, userId, score]
    );
    const scoreRecord = upsertResult.rows[0];

    // Count distinct users who have scored this activity
    const countResult = await client.query(
      'SELECT COUNT(*) AS cnt FROM activity_scores WHERE activity_id = $1',
      [activityId]
    );
    const scorerCount = parseInt(countResult.rows[0].cnt, 10);
    const bothScored = scorerCount >= 2;

    // Fetch current activity
    const activityResult = await client.query(
      'SELECT * FROM activities WHERE id = $1',
      [activityId]
    );
    let activity = activityResult.rows[0];
    if (!activity) {
      const err = new Error('Activity not found');
      err.status = 404;
      throw err;
    }

    // Auto-transition if both have scored and status is ReadyForScoring
    if (bothScored && activity.status === 'ReadyForScoring') {
      const updateResult = await client.query(
        `UPDATE activities
         SET status = 'ReadyForSchedule', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING *`,
        [activityId]
      );
      activity = updateResult.rows[0];
    }

    await client.query('COMMIT');
    return { scoreRecord, activity, bothScored };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Get scores for an activity.
 * Scores are hidden until both users have scored — before that, only the
 * requesting user's own score is returned.
 *
 * @param {number} activityId
 * @param {number} requestingUserId
 * @returns {{ scores: Array, average: number|null, bothScored: boolean }}
 */
export async function getActivityScores(activityId, requestingUserId) {
  const result = await pool.query(
    'SELECT * FROM activity_scores WHERE activity_id = $1',
    [activityId]
  );
  const allScores = result.rows;
  const bothScored = allScores.length >= 2;

  if (bothScored) {
    const sum = allScores.reduce((acc, s) => acc + s.score, 0);
    const average = Math.round(sum / allScores.length);
    return { scores: allScores, average, bothScored };
  }

  // Only one (or zero) scored — return only the requesting user's own score
  const ownScore = allScores.find((s) => s.user_id === requestingUserId) || null;
  return {
    scores: ownScore ? [ownScore] : [],
    average: null,
    bothScored,
  };
}

/**
 * Find activities in 'ReadyForScoring' status where the requesting user has NOT yet scored.
 * Includes activity details and tags, sorted by created_at DESC.
 *
 * @param {number} userId
 * @returns {Array}
 */
export async function getReadyToScoreActivities(userId) {
  const result = await pool.query(
    `SELECT
       a.*,
       COALESCE(
         json_agg(t.name ORDER BY t.name) FILTER (WHERE t.id IS NOT NULL),
         '[]'
       ) AS tags
     FROM activities a
     LEFT JOIN activity_tags at ON at.activity_id = a.id
     LEFT JOIN tags t ON t.id = at.tag_id
     WHERE a.status = 'ReadyForScoring'
       AND NOT EXISTS (
         SELECT 1 FROM activity_scores s
         WHERE s.activity_id = a.id AND s.user_id = $1
       )
     GROUP BY a.id
     ORDER BY a.created_at DESC`,
    [userId]
  );
  return result.rows;
}

/**
 * Find activities created by the requesting user that are still awaiting partner scoring.
 * @param {number} userId
 * @returns {Array}
 */
export async function getSentPendingActivities(userId) {
  const result = await pool.query(
    `SELECT
       a.*,
       COALESCE(
         json_agg(t.name ORDER BY t.name) FILTER (WHERE t.id IS NOT NULL),
         '[]'
       ) AS tags
     FROM activities a
     LEFT JOIN activity_tags at ON at.activity_id = a.id
     LEFT JOIN tags t ON t.id = at.tag_id
     WHERE a.status = 'ReadyForScoring'
       AND a.created_by_user_id = $1
       AND EXISTS (
         SELECT 1 FROM activity_scores s
         WHERE s.activity_id = a.id AND s.user_id = $1
       )
     GROUP BY a.id
     ORDER BY a.created_at DESC`,
    [userId]
  );
  return result.rows;
}

/**
 * Get the requesting user's score for a single activity, or null if not scored.
 *
 * @param {number} activityId
 * @param {number} userId
 * @returns {object|null}
 */
export async function getUserScore(activityId, userId) {
  const result = await pool.query(
    'SELECT * FROM activity_scores WHERE activity_id = $1 AND user_id = $2',
    [activityId, userId]
  );
  return result.rows[0] || null;
}

/**
 * Digest feed: activities awaiting this user's score.
 * @param {number} userId
 * @returns {Promise<Array<{id:number,title:string}>>}
 */
export async function getPendingScoringDigestItems(userId) {
  const result = await pool.query(
    `SELECT a.id, a.title
     FROM activities a
     WHERE a.status = 'ReadyForScoring'
       AND NOT EXISTS (
         SELECT 1
         FROM activity_scores s
         WHERE s.activity_id = a.id AND s.user_id = $1
       )
     ORDER BY a.created_at DESC`,
    [userId]
  );
  return result.rows;
}
