import pool from '../config/database.js';

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Given an array of tag names, ensure each tag exists in the tags table
 * (create custom tags on demand) and return their IDs.
 * @param {import('pg').PoolClient} client
 * @param {string[]} tagNames
 * @returns {Promise<number[]>}
 */
async function resolveTagIds(client, tagNames) {
  const ids = [];
  for (const rawName of tagNames) {
    const name = rawName.trim();
    if (!name) continue;

    // Upsert: insert if not exists, return existing row otherwise.
    const result = await client.query(
      `INSERT INTO tags (name, is_predefined)
       VALUES ($1, FALSE)
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [name]
    );
    ids.push(result.rows[0].id);
  }
  return ids;
}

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
 * Create a new activity.
 * Auto-sets status to 'ReadyForScoring'.
 * Handles tags: looks up by name, creates custom tags if needed.
 * @returns {Promise<object>} activity row with tags array
 */
export async function createActivity(activityData, userId) {
  const {
    title,
    description,
    effort_level,
    location_type,
    distance_miles,
    duration_minutes,
    address,
    privacy = 'Shared',
    is_repeatable = false,
    links = [],
    tags = [],
  } = activityData;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const insertResult = await client.query(
      `INSERT INTO activities
         (title, description, effort_level, location_type, distance_miles,
          duration_minutes, address, privacy, status, created_by_user_id,
          is_repeatable, links)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'ReadyForScoring',$9,$10,$11)
       RETURNING *`,
      [
        title,
        description ?? null,
        effort_level,
        location_type ?? null,
        distance_miles ?? null,
        duration_minutes ?? null,
        address ?? null,
        privacy,
        userId,
        is_repeatable,
        JSON.stringify(links),
      ]
    );

    const activity = insertResult.rows[0];

    if (tags.length > 0) {
      const tagIds = await resolveTagIds(client, tags);
      for (const tagId of tagIds) {
        await client.query(
          'INSERT INTO activity_tags (activity_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [activity.id, tagId]
        );
      }
    }

    await client.query('COMMIT');

    activity.tags = await fetchTagsForActivity(client, activity.id);
    return activity;
  } catch (err) {
    await client.query('ROLLBACK');
    if (err?.code === '23503' && err?.constraint === 'activities_created_by_user_id_fkey') {
      const authErr = new Error('Session user no longer exists. Please sign in again.');
      authErr.statusCode = 401;
      throw authErr;
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Get a single activity with its tags.
 * @returns {Promise<object|null>}
 */
export async function getActivityWithTags(activityId) {
  const result = await pool.query('SELECT * FROM activities WHERE id = $1', [activityId]);
  if (result.rows.length === 0) return null;

  const activity = result.rows[0];
  activity.tags = await fetchTagsForActivity(pool, activityId);
  return activity;
}

/**
 * List activities visible to userId with optional filters.
 * Visibility: Shared activities + user's own Private activities.
 * Includes average score when both users have scored.
 * @param {number} userId
 * @param {object} filters
 * @param {string}   [filters.status]
 * @param {string[]} [filters.tags]
 * @param {string}   [filters.location_type]
 * @param {number}   [filters.max_distance]
 * @param {string}   [filters.effort_level]
 * @returns {Promise<object[]>}
 */
export async function getAllActivities(userId, filters = {}) {
  const params = [userId];
  const conditions = [
    `(a.privacy = 'Shared' OR a.created_by_user_id = $1)`,
  ];

  if (filters.status) {
    params.push(filters.status);
    conditions.push(`a.status = $${params.length}`);
  }

  if (filters.location_type) {
    params.push(filters.location_type);
    conditions.push(`a.location_type = $${params.length}`);
  }

  if (filters.effort_level) {
    params.push(filters.effort_level);
    conditions.push(`a.effort_level = $${params.length}`);
  }

  if (filters.max_distance != null) {
    params.push(filters.max_distance);
    conditions.push(`(a.distance_miles IS NULL OR a.distance_miles <= $${params.length})`);
  }

  // Tag filter: activity must have ALL requested tags.
  let tagJoin = '';
  if (filters.tags && filters.tags.length > 0) {
    params.push(filters.tags);
    tagJoin = `
      JOIN activity_tags atf ON atf.activity_id = a.id
      JOIN tags tf ON tf.id = atf.tag_id AND tf.name = ANY($${params.length}::text[])`;
    // Group later will enforce that every tag matches via HAVING count.
    conditions.push(
      `a.id IN (
         SELECT at2.activity_id
         FROM activity_tags at2
         JOIN tags t2 ON t2.id = at2.tag_id
         WHERE t2.name = ANY($${params.length}::text[])
         GROUP BY at2.activity_id
         HAVING COUNT(DISTINCT t2.name) = ${filters.tags.length}
       )`
    );
    // Reset tagJoin — not needed since we use a subquery in the condition.
    tagJoin = '';
  }

  const whereClause = conditions.map((c) => `(${c})`).join(' AND ');

  const query = `
    SELECT
      a.*,
      u.username AS created_by_username,
      (
        SELECT su.username
        FROM scheduled_activities sa
        JOIN users su ON su.id = sa.proposed_by_user_id
        WHERE sa.activity_id = a.id AND sa.status != 'Cancelled'
        ORDER BY sa.created_at DESC
        LIMIT 1
      ) AS scheduled_by_username,
      COALESCE(
        (SELECT AVG(s.score)::numeric(5,2)
         FROM activity_scores s
         WHERE s.activity_id = a.id
         GROUP BY s.activity_id
         HAVING COUNT(*) >= 2),
        NULL
      ) AS avg_score,
      (
        SELECT COALESCE(json_agg(t.name ORDER BY t.name), '[]'::json)
        FROM activity_tags at_sub
        JOIN tags t ON t.id = at_sub.tag_id
        WHERE at_sub.activity_id = a.id
      ) AS tags
    FROM activities a
    LEFT JOIN users u ON u.id = a.created_by_user_id
    ${tagJoin}
    WHERE ${whereClause}
    ORDER BY avg_score DESC NULLS LAST, a.created_at DESC
  `;

  const result = await pool.query(query, params);
  return result.rows;
}

/**
 * Digest feed: recently created ideas visible to this user.
 * @param {number} userId
 * @returns {Promise<Array<{id:number,title:string}>>}
 */
export async function getNewIdeaDigestItems(userId) {
  const result = await pool.query(
    `SELECT id, title
     FROM activities
     WHERE status = 'ReadyForScoring'
       AND (privacy = 'Shared' OR created_by_user_id = $1)
     ORDER BY created_at DESC
     LIMIT 10`,
    [userId]
  );
  return result.rows;
}

/**
 * Update an activity.
 * Shared activities: any user can edit.
 * Private activities: only creator can edit.
 * @returns {Promise<object>} updated activity with tags
 * @throws {Error} with .statusCode if not authorized or not found
 */
export async function updateActivity(activityId, updates, userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await client.query('SELECT * FROM activities WHERE id = $1', [activityId]);
    if (existing.rows.length === 0) {
      const err = new Error('Activity not found');
      err.statusCode = 404;
      throw err;
    }

    const activity = existing.rows[0];

    if (activity.privacy === 'Private' && activity.created_by_user_id !== userId) {
      const err = new Error('Only the creator can edit a private activity');
      err.statusCode = 403;
      throw err;
    }

    const allowedFields = [
      'title', 'description', 'effort_level', 'location_type',
      'distance_miles', 'duration_minutes', 'address', 'privacy',
      'status', 'is_repeatable', 'links',
    ];

    const setClauses = ['updated_at = CURRENT_TIMESTAMP'];
    const params = [];

    for (const field of allowedFields) {
      if (field in updates) {
        params.push(field === 'links' ? JSON.stringify(updates[field]) : updates[field]);
        setClauses.push(`${field} = $${params.length}`);
      }
    }

    params.push(activityId);
    const setStr = setClauses.join(', ');

    const updateResult = await client.query(
      `UPDATE activities SET ${setStr} WHERE id = $${params.length} RETURNING *`,
      params
    );

    const updated = updateResult.rows[0];

    if (Array.isArray(updates.tags)) {
      await client.query('DELETE FROM activity_tags WHERE activity_id = $1', [activityId]);
      if (updates.tags.length > 0) {
        const tagIds = await resolveTagIds(client, updates.tags);
        for (const tagId of tagIds) {
          await client.query(
            'INSERT INTO activity_tags (activity_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [activityId, tagId]
          );
        }
      }
    }

    await client.query('COMMIT');

    updated.tags = await fetchTagsForActivity(client, activityId);
    return updated;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Hard-delete an activity. Only the creator can delete.
 * @throws {Error} with .statusCode
 */
export async function deleteActivity(activityId, requestingUserId) {
  const existing = await pool.query('SELECT created_by_user_id FROM activities WHERE id = $1', [activityId]);
  if (existing.rows.length === 0) {
    const err = new Error('Activity not found');
    err.statusCode = 404;
    throw err;
  }

  if (existing.rows[0].created_by_user_id !== requestingUserId) {
    const err = new Error('Only the creator can delete this activity');
    err.statusCode = 403;
    throw err;
  }

  await pool.query('DELETE FROM activities WHERE id = $1', [activityId]);
}

/**
 * Archive an activity (set status to 'Archived'). Only creator can do this.
 * @returns {Promise<object>} updated activity with tags
 * @throws {Error} with .statusCode
 */
export async function archiveActivity(activityId, requestingUserId) {
  const existing = await pool.query('SELECT * FROM activities WHERE id = $1', [activityId]);
  if (existing.rows.length === 0) {
    const err = new Error('Activity not found');
    err.statusCode = 404;
    throw err;
  }

  if (existing.rows[0].created_by_user_id !== requestingUserId) {
    const err = new Error('Only the creator can archive this activity');
    err.statusCode = 403;
    throw err;
  }

  const result = await pool.query(
    `UPDATE activities
     SET status = 'Archived', updated_at = CURRENT_TIMESTAMP
     WHERE id = $1
     RETURNING *`,
    [activityId]
  );

  const activity = result.rows[0];
  activity.tags = await fetchTagsForActivity(pool, activityId);
  return activity;
}

/**
 * Unarchive an activity (set status back to 'Done'). Only creator can do this.
 * @returns {Promise<object>} updated activity with tags
 * @throws {Error} with .statusCode
 */
export async function unarchiveActivity(activityId, requestingUserId) {
  const existing = await pool.query('SELECT * FROM activities WHERE id = $1', [activityId]);
  if (existing.rows.length === 0) {
    const err = new Error('Activity not found');
    err.statusCode = 404;
    throw err;
  }

  const activity = existing.rows[0];

  if (activity.created_by_user_id !== requestingUserId) {
    const err = new Error('Only the creator can unarchive this activity');
    err.statusCode = 403;
    throw err;
  }

  if (activity.status !== 'Archived') {
    const err = new Error('Activity is not archived');
    err.statusCode = 400;
    throw err;
  }

  const result = await pool.query(
    `UPDATE activities
     SET status = 'Done', updated_at = CURRENT_TIMESTAMP
     WHERE id = $1
     RETURNING *`,
    [activityId]
  );

  const updated = result.rows[0];
  updated.tags = await fetchTagsForActivity(pool, activityId);
  return updated;
}

/**
 * Return all completion log entries for an activity.
 * @returns {Promise<object[]>}
 */
export async function getCompletionLog(activityId) {
  const result = await pool.query(
    `SELECT * FROM completion_log WHERE activity_id = $1 ORDER BY completed_at DESC`,
    [activityId]
  );
  return result.rows;
}
