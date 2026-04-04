import pool from '../config/database.js';
import { getAllActivities } from './activityService.js';
import { getEntries } from './rememberService.js';

const EXPORT_VERSION = 1;
const APP_NAME = 'tandem';
const APP_VERSION = '0.1.0';

function validationError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function toIsoValue(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(toIsoValue);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) => [key, toIsoValue(inner)])
    );
  }
  return value;
}

function validateExportPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw validationError('Invalid payload: object required');
  }

  if (payload.exportVersion !== EXPORT_VERSION) {
    throw validationError(`Invalid payload: exportVersion must be ${EXPORT_VERSION}`);
  }

  if (!payload.exportedAt || typeof payload.exportedAt !== 'string') {
    throw validationError('Invalid payload: exportedAt is required');
  }

  if (!payload.app || typeof payload.app !== 'object') {
    throw validationError('Invalid payload: app metadata is required');
  }

  if (!payload.app.name || !payload.app.version) {
    throw validationError('Invalid payload: app.name and app.version are required');
  }

  if (!Number.isInteger(payload.exportingUserId)) {
    throw validationError('Invalid payload: exportingUserId must be an integer');
  }

  if (!payload.data || typeof payload.data !== 'object') {
    throw validationError('Invalid payload: data section is required');
  }

  const sections = [
    'activities',
    'scheduledActivities',
    'activityScores',
    'completionLog',
    'rememberEntries',
  ];

  for (const section of sections) {
    if (!Array.isArray(payload.data[section])) {
      throw validationError(`Invalid payload: data.${section} must be an array`);
    }
  }

  const activityIds = new Set(
    payload.data.activities
      .map((activity) => activity?.id)
      .filter((id) => Number.isInteger(id))
  );

  if (activityIds.size !== payload.data.activities.length) {
    throw validationError('Invalid payload: every activity must include an integer id');
  }

  const validateActivityRef = (rows, key) => {
    for (const row of rows) {
      if (!Number.isInteger(row?.activity_id) || !activityIds.has(row.activity_id)) {
        throw validationError(`Invalid payload: ${key} has unknown activity_id`);
      }
    }
  };

  validateActivityRef(payload.data.scheduledActivities, 'scheduledActivities');
  validateActivityRef(payload.data.activityScores, 'activityScores');
  validateActivityRef(payload.data.completionLog, 'completionLog');
}

async function resolveUserId(client, sourceUserId, fallbackUserId, cache) {
  if (!Number.isInteger(sourceUserId)) {
    return fallbackUserId;
  }

  if (cache.has(sourceUserId)) {
    return cache.get(sourceUserId);
  }

  const existing = await client.query('SELECT id FROM users WHERE id = $1', [sourceUserId]);
  const resolved = existing.rows.length > 0 ? sourceUserId : fallbackUserId;
  cache.set(sourceUserId, resolved);
  return resolved;
}

async function resolveTagIds(client, tagNames = []) {
  const ids = [];

  for (const tagName of tagNames) {
    if (!tagName || typeof tagName !== 'string' || !tagName.trim()) {
      continue;
    }

    const result = await client.query(
      `INSERT INTO tags (name, is_predefined)
       VALUES ($1, FALSE)
       ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [tagName.trim()]
    );

    ids.push(result.rows[0].id);
  }

  return ids;
}

export async function buildExportPayload(userId) {
  const activities = await getAllActivities(userId);
  const rememberEntries = await getEntries(userId);
  const activityIds = activities.map((activity) => activity.id);

  let scheduledActivities = [];
  let activityScores = [];
  let completionLog = [];

  if (activityIds.length > 0) {
    const scheduledResult = await pool.query(
      `SELECT *
       FROM scheduled_activities
       WHERE activity_id = ANY($1::int[])
       ORDER BY created_at ASC, id ASC`,
      [activityIds]
    );
    scheduledActivities = scheduledResult.rows;

    const scoreResult = await pool.query(
      `SELECT *
       FROM activity_scores
       WHERE activity_id = ANY($1::int[])
       ORDER BY created_at ASC, id ASC`,
      [activityIds]
    );
    activityScores = scoreResult.rows;

    const completionResult = await pool.query(
      `SELECT *
       FROM completion_log
       WHERE activity_id = ANY($1::int[])
       ORDER BY completed_at ASC, id ASC`,
      [activityIds]
    );
    completionLog = completionResult.rows;
  }

  return {
    exportVersion: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    app: {
      name: APP_NAME,
      version: APP_VERSION,
    },
    exportingUserId: userId,
    data: {
      activities: toIsoValue(activities),
      scheduledActivities: toIsoValue(scheduledActivities),
      activityScores: toIsoValue(activityScores),
      completionLog: toIsoValue(completionLog),
      rememberEntries: toIsoValue(rememberEntries),
    },
  };
}

export async function restoreFromPayload(payload, requestingUserId) {
  validateExportPayload(payload);

  const client = await pool.connect();
  const userIdCache = new Map();
  const activityIdMap = new Map();

  try {
    await client.query('BEGIN');

    for (const activity of payload.data.activities) {
      const createdByUserId = await resolveUserId(
        client,
        activity.created_by_user_id,
        requestingUserId,
        userIdCache
      );

      const insertResult = await client.query(
        `INSERT INTO activities
          (title, description, effort_level, location_type, distance_miles,
           duration_minutes, address, privacy, status, created_by_user_id,
           is_repeatable, links, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         RETURNING id`,
        [
          activity.title,
          activity.description ?? null,
          activity.effort_level ?? 'Low',
          activity.location_type ?? null,
          activity.distance_miles ?? null,
          activity.duration_minutes ?? null,
          activity.address ?? null,
          activity.privacy ?? 'Shared',
          activity.status ?? 'ReadyForScoring',
          createdByUserId,
          activity.is_repeatable ?? false,
          JSON.stringify(activity.links ?? []),
          activity.created_at ?? new Date().toISOString(),
          activity.updated_at ?? activity.created_at ?? new Date().toISOString(),
        ]
      );

      const newActivityId = insertResult.rows[0].id;
      activityIdMap.set(activity.id, newActivityId);

      const tagIds = await resolveTagIds(client, activity.tags ?? []);
      for (const tagId of tagIds) {
        await client.query(
          `INSERT INTO activity_tags (activity_id, tag_id)
           VALUES ($1, $2)
           ON CONFLICT DO NOTHING`,
          [newActivityId, tagId]
        );
      }
    }

    for (const scheduled of payload.data.scheduledActivities) {
      const mappedActivityId = activityIdMap.get(scheduled.activity_id);
      if (!mappedActivityId) {
        throw validationError('Invalid payload: restore activity remap failed');
      }

      const proposedByUserId = await resolveUserId(
        client,
        scheduled.proposed_by_user_id,
        requestingUserId,
        userIdCache
      );

      const confirmedByUserId = scheduled.confirmed_by_user_id == null
        ? null
        : await resolveUserId(
          client,
          scheduled.confirmed_by_user_id,
          requestingUserId,
          userIdCache
        );

      await client.query(
        `INSERT INTO scheduled_activities
          (activity_id, proposed_by_user_id, proposed_time, end_time,
           confirmed_by_user_id, confirmed_at, status, calendar_event_id,
           created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [
          mappedActivityId,
          proposedByUserId,
          scheduled.proposed_time,
          scheduled.end_time ?? null,
          confirmedByUserId,
          scheduled.confirmed_at ?? null,
          scheduled.status ?? 'Pending',
          scheduled.calendar_event_id ?? null,
          scheduled.created_at ?? new Date().toISOString(),
          scheduled.updated_at ?? scheduled.created_at ?? new Date().toISOString(),
        ]
      );
    }

    for (const score of payload.data.activityScores) {
      const mappedActivityId = activityIdMap.get(score.activity_id);
      if (!mappedActivityId) {
        throw validationError('Invalid payload: restore activity remap failed');
      }

      const scoreUserId = await resolveUserId(
        client,
        score.user_id,
        requestingUserId,
        userIdCache
      );

      await client.query(
        `INSERT INTO activity_scores
          (activity_id, user_id, score, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (activity_id, user_id)
         DO UPDATE SET score = EXCLUDED.score, updated_at = EXCLUDED.updated_at`,
        [
          mappedActivityId,
          scoreUserId,
          score.score,
          score.created_at ?? new Date().toISOString(),
          score.updated_at ?? score.created_at ?? new Date().toISOString(),
        ]
      );
    }

    for (const completion of payload.data.completionLog) {
      const mappedActivityId = activityIdMap.get(completion.activity_id);
      if (!mappedActivityId) {
        throw validationError('Invalid payload: restore activity remap failed');
      }

      await client.query(
        `INSERT INTO completion_log (activity_id, completed_at)
         VALUES ($1, $2)`,
        [mappedActivityId, completion.completed_at ?? new Date().toISOString()]
      );
    }

    for (const rememberEntry of payload.data.rememberEntries) {
      const entryUserId = await resolveUserId(
        client,
        rememberEntry.user_id,
        requestingUserId,
        userIdCache
      );

      await client.query(
        `INSERT INTO remember_entries
          (user_id, key, value, category, privacy, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          entryUserId,
          rememberEntry.key,
          rememberEntry.value,
          rememberEntry.category ?? null,
          rememberEntry.privacy ?? 'Shared',
          rememberEntry.created_at ?? new Date().toISOString(),
          rememberEntry.updated_at ?? rememberEntry.created_at ?? new Date().toISOString(),
        ]
      );
    }

    await client.query('COMMIT');

    return {
      restoredActivities: payload.data.activities.length,
      restoredRememberEntries: payload.data.rememberEntries.length,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error.statusCode ? error : validationError(`Restore transaction failed: ${error.message}`);
  } finally {
    client.release();
  }
}
