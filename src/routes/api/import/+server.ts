import { json, type RequestHandler } from '@sveltejs/kit';

import { pool } from '$lib/server/db/pool.js';
import { upsertTags } from '$lib/server/services/tags.js';
import { type ImportPayload, validateImportPayload } from './validate.js';

function parseNullableDate(value: string | null | undefined) {
	if (value === null || value === undefined) {
		return null;
	}

	return new Date(value);
}

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	let data: ImportPayload;
	try {
		data = validateImportPayload(body);
	} catch {
		return json({ error: 'Invalid import format' }, { status: 400 });
	}

	const client = await pool.connect();
	const runQuery = <T extends import('pg').QueryResultRow = import('pg').QueryResultRow>(
		text: string,
		values?: unknown[]
	) => client.query<T>(text, values);

	try {
		await runQuery('BEGIN');

		if (data.tags.length > 0) {
			await upsertTags(
				data.tags.map((tag) => tag.name),
				runQuery
			);
		}

		for (const activity of data.activities) {
			const createdBy = activity.created_by_user_id ?? activity.created_by;
			if (!createdBy) {
				throw new Error('Activity created_by_user_id is required');
			}

			await runQuery(
				`INSERT INTO activities (
					id,
					title,
					description,
					effort_level,
					location_type,
					status,
					created_by_user_id,
					duration_minutes,
					photo_url,
					scheduled_for,
					completed_at,
					archived_at,
					created_at,
					updated_at
				)
				VALUES (
					$1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12,
					COALESCE($13::timestamptz, NOW()),
					COALESCE($14::timestamptz, NOW())
				)
				ON CONFLICT (id) DO UPDATE SET
					title = EXCLUDED.title,
					description = EXCLUDED.description,
					effort_level = EXCLUDED.effort_level,
					location_type = EXCLUDED.location_type,
					status = EXCLUDED.status,
					created_by_user_id = EXCLUDED.created_by_user_id,
					duration_minutes = EXCLUDED.duration_minutes,
					photo_url = EXCLUDED.photo_url,
					scheduled_for = EXCLUDED.scheduled_for,
					completed_at = EXCLUDED.completed_at,
					archived_at = EXCLUDED.archived_at`,
				[
					activity.id,
					activity.title,
					activity.description,
					activity.effort_level,
					activity.location_type,
					activity.status,
					createdBy,
					activity.duration_minutes,
					activity.photo_url,
					parseNullableDate(activity.scheduled_for),
					parseNullableDate(activity.completed_at),
					parseNullableDate(activity.archived_at),
					parseNullableDate(activity.created_at),
					parseNullableDate(activity.updated_at)
				]
			);

			await runQuery('DELETE FROM activity_tags WHERE activity_id = $1', [activity.id]);
			if (activity.tags.length > 0) {
				const tagIds = await upsertTags(activity.tags, runQuery);
				for (const tagId of tagIds) {
					await runQuery(
						`INSERT INTO activity_tags (activity_id, tag_id)
						 VALUES ($1, $2)
						 ON CONFLICT (activity_id, tag_id) DO NOTHING`,
						[activity.id, tagId]
					);
				}
			}
		}

		for (const score of data.scores) {
			await runQuery(
				`INSERT INTO scores (activity_id, user_id, score, created_at, updated_at)
				 VALUES ($1, $2, $3, COALESCE($4::timestamptz, NOW()), COALESCE($5::timestamptz, NOW()))
				 ON CONFLICT (activity_id, user_id) DO UPDATE SET
				 score = EXCLUDED.score,
				 updated_at = EXCLUDED.updated_at`,
				[
					score.activity_id,
					score.user_id,
					score.score,
					parseNullableDate(score.created_at),
					parseNullableDate(score.updated_at)
				]
			);
		}

		for (const schedule of data.schedules) {
			await runQuery(
				`INSERT INTO schedules (
					activity_id,
					proposed_by,
					proposed_time,
					status,
					proposer_calendar_event_id,
					partner_calendar_event_id,
					created_at
				)
				VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::timestamptz, NOW()))
				ON CONFLICT (activity_id) DO UPDATE SET
					proposed_by = EXCLUDED.proposed_by,
					proposed_time = EXCLUDED.proposed_time,
					status = EXCLUDED.status,
					proposer_calendar_event_id = EXCLUDED.proposer_calendar_event_id,
					partner_calendar_event_id = EXCLUDED.partner_calendar_event_id`,
				[
					schedule.activity_id,
					schedule.proposed_by,
					new Date(schedule.proposed_time),
					schedule.status,
					schedule.proposer_calendar_event_id ?? null,
					schedule.partner_calendar_event_id ?? null,
					parseNullableDate(schedule.created_at)
				]
			);
		}

		await runQuery(
			`SELECT setval(pg_get_serial_sequence('activities', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM activities), 0), 1))`
		);
		await runQuery(`SELECT setval(pg_get_serial_sequence('tags', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM tags), 0), 1))`);
		await runQuery(
			`SELECT setval(pg_get_serial_sequence('scores', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM scores), 0), 1))`
		);
		await runQuery(
			`SELECT setval(pg_get_serial_sequence('schedules', 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM schedules), 0), 1))`
		);

		await runQuery('COMMIT');
		return json({ ok: true, imported: data.activities.length });
	} catch (error) {
		await runQuery('ROLLBACK');
		if (error && typeof error === 'object' && 'code' in error && error.code === '23503') {
			return json({ error: 'Import references unknown users or activities' }, { status: 400 });
		}
		throw error;
	} finally {
		client.release();
	}
};
