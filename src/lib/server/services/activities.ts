import type {
	Activity,
	ActivityFilters,
	ActivityStatus,
	CreateActivityInput,
	UpdateActivityInput
} from '$lib/types';
import type pg from 'pg';
import { pool, query } from '$lib/server/db/pool.js';
import { upsertTags } from './tags.js';

interface ActivityRow {
	id: number | string;
	title: string;
	description: string | null;
	effort_level: Activity['effort_level'];
	location_type: Activity['location_type'];
	is_repeatable: boolean;
	status: ActivityStatus;
	created_by_user_id: number | string;
	duration_minutes: number | string | null;
	photo_url: string | null;
	scheduled_for: Date | null;
	completed_at: Date | null;
	archived_at: Date | null;
	created_at: Date;
	updated_at: Date;
	tags: string[] | null;
	avg_score: number | string | null;
	score_count: number | string;
	my_score: number | string | null;
	partner_score: number | string | null;
}

type QueryExecutor = <T extends pg.QueryResultRow = pg.QueryResultRow>(
	text: string,
	values?: unknown[]
) => Promise<pg.QueryResult<T>>;

const activitySelect = `
	SELECT
		a.id,
		a.title,
		a.description,
		a.effort_level,
		a.location_type,
		a.is_repeatable,
		a.status,
		a.created_by_user_id,
		a.duration_minutes,
		a.photo_url,
		a.scheduled_for,
		a.completed_at,
		a.archived_at,
		a.created_at,
		a.updated_at,
		COALESCE(array_agg(DISTINCT t.name) FILTER (WHERE t.name IS NOT NULL), '{}'::text[]) AS tags,
		AVG(s.score)::float8 AS avg_score,
		COUNT(DISTINCT s.id)::int AS score_count,
		NULL::int AS my_score,
		NULL::int AS partner_score
	FROM activities a
	LEFT JOIN activity_tags at ON at.activity_id = a.id
	LEFT JOIN tags t ON t.id = at.tag_id
	LEFT JOIN scores s ON s.activity_id = a.id
`;

function parseId(value: number | string, fieldName: string) {
	const id = Number(value);
	if (!Number.isSafeInteger(id) || id <= 0) {
		throw new Error(`Invalid ${fieldName} returned from database`);
	}
	return id;
}

function parseNonNegativeInt(value: number | string, fieldName: string) {
	const numericValue = Number(value);
	if (!Number.isSafeInteger(numericValue) || numericValue < 0) {
		throw new Error(`Invalid ${fieldName} returned from database`);
	}
	return numericValue;
}

function parseNullableNumber(value: number | string | null, fieldName: string) {
	if (value === null) {
		return null;
	}
	const numberValue = Number(value);
	if (!Number.isFinite(numberValue)) {
		throw new Error(`Invalid ${fieldName} returned from database`);
	}
	return numberValue;
}

function normalizeTagName(name: string) {
	return name.trim().toLowerCase();
}

function normalizeTagList(tags: string[] | undefined) {
	if (!tags) {
		return [];
	}
	return [...new Set(tags.map(normalizeTagName).filter((tag) => tag.length > 0))];
}

function mapActivityRow(row: ActivityRow): Activity {
	const tags = (row.tags ?? []).filter((tag) => tag.length > 0).sort((a, b) => a.localeCompare(b));

	return {
		id: parseId(row.id, 'activity id'),
		title: row.title,
		description: row.description,
		effort_level: row.effort_level,
		location_type: row.location_type,
		is_repeatable: row.is_repeatable,
		status: row.status,
		created_by: parseId(row.created_by_user_id, 'created_by_user_id'),
		duration_minutes: parseNullableNumber(row.duration_minutes, 'duration_minutes'),
		photo_url: row.photo_url,
		scheduled_for: row.scheduled_for,
		completed_at: row.completed_at,
		archived_at: row.archived_at,
		created_at: row.created_at,
		updated_at: row.updated_at,
		tags,
		avg_score: parseNullableNumber(row.avg_score, 'avg_score'),
		score_count: parseNonNegativeInt(row.score_count, 'score_count'),
		my_score: parseNullableNumber(row.my_score, 'my_score'),
		partner_score: parseNullableNumber(row.partner_score, 'partner_score')
	};
}

async function assignTags(activityId: number, tagNames: string[], runQuery: QueryExecutor = query) {
	const tagIds = await upsertTags(tagNames, runQuery);
	if (tagIds.length === 0) {
		return;
	}

	await runQuery(
		`INSERT INTO activity_tags (activity_id, tag_id)
		 SELECT $1, tag_id
		 FROM unnest($2::bigint[]) AS tag_id
		 ON CONFLICT (activity_id, tag_id) DO NOTHING`,
		[activityId, tagIds]
	);
}

async function replaceTags(activityId: number, tagNames: string[], runQuery: QueryExecutor = query) {
	await runQuery('DELETE FROM activity_tags WHERE activity_id = $1', [activityId]);
	if (tagNames.length > 0) {
		await assignTags(activityId, tagNames, runQuery);
	}
}

export async function createActivity(input: CreateActivityInput): Promise<Activity> {
	const tags = normalizeTagList(input.tags);
	const status: ActivityStatus = input.status ?? 'scoring';
	const client = await pool.connect();
	const runQuery: QueryExecutor = (text, values) => client.query(text, values);
	let activityId: number;

	try {
		await runQuery('BEGIN');
		const result = await runQuery<ActivityRow>(
			`INSERT INTO activities (
				title,
				description,
				effort_level,
				location_type,
				is_repeatable,
				status,
				created_by_user_id,
				duration_minutes,
				photo_url,
				scheduled_for
			)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
			RETURNING id`,
			[
				input.title,
				input.description ?? null,
				input.effort_level,
				input.location_type,
				input.is_repeatable ?? true,
				status,
				input.created_by,
				input.duration_minutes ?? null,
				input.photo_url ?? null,
				input.scheduled_for ?? null
			]
		);

		const row = result.rows[0];
		if (!row) {
			throw new Error('Failed to create activity: database did not return RETURNING id row');
		}

		activityId = parseId(row.id, 'activity id');
		if (tags.length > 0) {
			await assignTags(activityId, tags, runQuery);
		}

		await runQuery('COMMIT');
	} catch (error) {
		await runQuery('ROLLBACK');
		throw error;
	} finally {
		client.release();
	}

	const activity = await getActivity(activityId);
	if (!activity) {
		throw new Error('Failed to load newly created activity');
	}

	return activity;
}

export async function getActivities(filters: ActivityFilters = {}): Promise<Activity[]> {
	const values: unknown[] = [];
	const conditions: string[] = [];

	if (filters.effort_level) {
		values.push(filters.effort_level);
		conditions.push(`a.effort_level = $${values.length}`);
	}

	if (filters.location_type) {
		values.push(filters.location_type);
		conditions.push(`a.location_type = $${values.length}`);
	}

	if (filters.status) {
		values.push(filters.status);
		conditions.push(`a.status = $${values.length}`);
	}

	if (filters.tags && filters.tags.length > 0) {
		const normalizedTags = filters.tags.map(normalizeTagName).filter((t) => t.length > 0);
		if (normalizedTags.length > 0) {
			values.push(normalizedTags);
			const arrayIdx = values.length;
			values.push(normalizedTags.length);
			const countIdx = values.length;
			conditions.push(
				`(SELECT COUNT(DISTINCT ft.name)
					FROM activity_tags fat
					JOIN tags ft ON ft.id = fat.tag_id
					WHERE fat.activity_id = a.id
						AND ft.name = ANY($${arrayIdx}::text[])
				) = $${countIdx}`
			);
		}
	}

	const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

	const result = await query<ActivityRow>(
		`${activitySelect}
		${whereClause}
		GROUP BY a.id
		ORDER BY a.created_at DESC, a.id DESC`,
		values
	);

	return result.rows.map(mapActivityRow);
}

export async function getActivity(id: number): Promise<Activity | null> {
	const result = await query<ActivityRow>(
		`${activitySelect}
		WHERE a.id = $1
		GROUP BY a.id`,
		[id]
	);

	const row = result.rows[0];
	return row ? mapActivityRow(row) : null;
}

export async function updateActivity(id: number, input: UpdateActivityInput): Promise<Activity | null> {
	const setClauses: string[] = [];
	const values: unknown[] = [];
	const client = await pool.connect();
	const runQuery: QueryExecutor = (text, queryValues) => client.query(text, queryValues);
	let activityExists = false;

	const updatableFields: [keyof UpdateActivityInput, string][] = [
		['title', 'title'],
		['description', 'description'],
		['effort_level', 'effort_level'],
		['location_type', 'location_type'],
		['is_repeatable', 'is_repeatable'],
		['status', 'status'],
		['duration_minutes', 'duration_minutes'],
		['photo_url', 'photo_url'],
		['scheduled_for', 'scheduled_for'],
		['completed_at', 'completed_at'],
		['archived_at', 'archived_at']
	];

	for (const [inputKey, columnName] of updatableFields) {
		const value = input[inputKey];
		if (value !== undefined) {
			values.push(value);
			setClauses.push(`${columnName} = $${values.length}`);
		}
	}

	try {
		await runQuery('BEGIN');

		if (setClauses.length > 0) {
			values.push(id);
			const updateResult = await runQuery<{ id: number | string }>(
				`UPDATE activities
				 SET ${setClauses.join(', ')}
				 WHERE id = $${values.length}
				 RETURNING id`,
				values
			);
			activityExists = Boolean(updateResult.rows[0]);
		} else {
			const existsResult = await runQuery<{ id: number | string }>('SELECT id FROM activities WHERE id = $1', [
				id
			]);
			activityExists = Boolean(existsResult.rows[0]);
		}

		if (!activityExists) {
			await runQuery('ROLLBACK');
			return null;
		}

		if (input.tags !== undefined) {
			await replaceTags(id, normalizeTagList(input.tags), runQuery);
		}

		await runQuery('COMMIT');
	} catch (error) {
		await runQuery('ROLLBACK');
		throw error;
	} finally {
		client.release();
	}

	return getActivity(id);
}

export async function deleteActivity(id: number): Promise<boolean> {
	return deleteActivityWithQuery(id, query);
}

export async function deleteActivityWithQuery(id: number, runQuery: QueryExecutor): Promise<boolean> {
	const result = await runQuery<{ id: number | string }>(
		`DELETE FROM activities
		 WHERE id = $1
		 RETURNING id`,
		[id]
	);

	return Boolean(result.rows[0]);
}

export async function advanceStatus(id: number): Promise<Activity | null> {
	const updateResult = await query<{ id: number | string }>(
		`WITH progressed AS (
			UPDATE activities
			SET
				status = CASE status
					WHEN 'scoring'::activity_status THEN 'ready'::activity_status
					WHEN 'ready'::activity_status THEN 'scheduled'::activity_status
					WHEN 'scheduled'::activity_status THEN 'done'::activity_status
					WHEN 'done'::activity_status THEN 'archived'::activity_status
					ELSE 'archived'::activity_status
				END,
				completed_at = CASE
					WHEN status = 'scheduled'::activity_status AND completed_at IS NULL THEN NOW()
					ELSE completed_at
				END,
				archived_at = CASE
					WHEN status = 'done'::activity_status AND archived_at IS NULL THEN NOW()
					ELSE archived_at
				END
			WHERE id = $1
			RETURNING id
		)
		SELECT id FROM progressed`,
		[id]
	);

	if (!updateResult.rows[0]) {
		return null;
	}

	return getActivity(id);
}

export async function unarchiveActivity(id: number): Promise<Activity | null> {
	const updateResult = await query<{ id: number | string }>(
		`UPDATE activities
		 SET status = 'done'::activity_status,
		     archived_at = NULL
		 WHERE id = $1
		   AND status = 'archived'::activity_status
		 RETURNING id`,
		[id]
	);

	if (!updateResult.rows[0]) {
		return null;
	}

	return getActivity(id);
}
