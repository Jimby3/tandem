import type { Schedule, ScheduleStatus } from '$lib/types';
import type pg from 'pg';
import { pool, query } from '$lib/server/db/pool.js';

interface ScheduleRow {
	id: number | string;
	activity_id: number | string;
	activity_title?: string | null;
	proposed_by: number | string;
	proposed_time: Date;
	status: ScheduleStatus;
	proposer_calendar_event_id: string | null;
	partner_calendar_event_id: string | null;
	created_at: Date;
}

interface UpdatedCountRow {
	updated_count: number | string;
}

type QueryExecutor = <T extends pg.QueryResultRow = pg.QueryResultRow>(
	text: string,
	values?: unknown[]
) => Promise<pg.QueryResult<T>>;

export interface ProposeScheduleInput {
	activityId: number;
	proposedBy: number;
	proposedTime: Date | string;
}

function parseId(value: number | string, fieldName: string) {
	const id = Number(value);
	if (!Number.isSafeInteger(id) || id <= 0) {
		throw new Error(`Invalid ${fieldName} returned from database`);
	}
	return id;
}

function parseStatus(value: string): ScheduleStatus {
	const validStatuses: ScheduleStatus[] = ['pending', 'accepted', 'declined', 'cancelled', 'completed'];
	if (!validStatuses.includes(value as ScheduleStatus)) {
		throw new Error(`Invalid schedule status returned from database: ${value}`);
	}
	return value as ScheduleStatus;
}

function mapScheduleRow(row: ScheduleRow): Schedule {
	const schedule: Schedule = {
		id: parseId(row.id, 'schedule id'),
		activity_id: parseId(row.activity_id, 'schedule activity_id'),
		proposed_by: parseId(row.proposed_by, 'schedule proposed_by'),
		proposed_time: row.proposed_time,
		status: parseStatus(row.status),
		proposer_calendar_event_id: row.proposer_calendar_event_id,
		partner_calendar_event_id: row.partner_calendar_event_id,
		created_at: row.created_at
	};

	if (row.activity_title !== undefined && row.activity_title !== null) {
		schedule.activity_title = row.activity_title;
	}

	return schedule;
}

export async function proposeSchedule(input: ProposeScheduleInput): Promise<Schedule> {
	const result = await query<ScheduleRow>(
		`INSERT INTO schedules (activity_id, proposed_by, proposed_time)
		 VALUES ($1, $2, $3)
		 ON CONFLICT (activity_id) DO UPDATE
		 SET proposed_by = EXCLUDED.proposed_by,
			proposed_time = EXCLUDED.proposed_time,
			status = 'pending',
			proposer_calendar_event_id = NULL,
			partner_calendar_event_id = NULL,
			created_at = NOW()
		 WHERE schedules.status IN ('pending', 'declined', 'cancelled')
		 RETURNING
			id,
			activity_id,
			proposed_by,
			proposed_time,
			status,
			proposer_calendar_event_id,
			partner_calendar_event_id,
			created_at`,
		[input.activityId, input.proposedBy, input.proposedTime]
	);
	const row = result.rows[0];
	if (!row) {
		throw new Error('Cannot propose schedule while existing schedule is accepted or completed');
	}

	return mapScheduleRow(row);
}

export async function acceptSchedule(scheduleId: number): Promise<Schedule | null> {
	const client = await pool.connect();
	const runQuery: QueryExecutor = (text, values) => client.query(text, values);

	try {
		await runQuery('BEGIN');
		const updateResult = await runQuery<ScheduleRow>(
			`UPDATE schedules
			 SET status = 'accepted'
			 WHERE id = $1
				AND status = 'pending'
			 RETURNING
				id,
				activity_id,
				proposed_by,
				proposed_time,
				status,
				proposer_calendar_event_id,
				partner_calendar_event_id,
				created_at`,
			[scheduleId]
		);
		const row = updateResult.rows[0];
		if (!row) {
			await runQuery('ROLLBACK');
			return null;
		}

		await runQuery(
			`UPDATE activities
			 SET status = 'scheduled'::activity_status
			 WHERE id = $1`,
			[parseId(row.activity_id, 'schedule activity_id')]
		);

		await runQuery('COMMIT');
		return mapScheduleRow(row);
	} catch (error) {
		await runQuery('ROLLBACK');
		throw error;
	} finally {
		client.release();
	}
}

export async function declineSchedule(scheduleId: number): Promise<Schedule | null> {
	const result = await query<ScheduleRow>(
		`UPDATE schedules
		 SET status = 'declined'
		 WHERE id = $1
			AND status = 'pending'
		 RETURNING
			id,
			activity_id,
			proposed_by,
			proposed_time,
			status,
			proposer_calendar_event_id,
			partner_calendar_event_id,
			created_at`,
		[scheduleId]
	);

	const row = result.rows[0];
	return row ? mapScheduleRow(row) : null;
}

export async function cancelSchedule(scheduleId: number): Promise<Schedule | null> {
	const client = await pool.connect();
	const runQuery: QueryExecutor = (text, values) => client.query(text, values);

	try {
		await runQuery('BEGIN');
		const updateResult = await runQuery<ScheduleRow>(
			`UPDATE schedules
			 SET status = 'cancelled'
			 WHERE id = $1
				AND status IN ('pending', 'accepted')
			 RETURNING
				id,
				activity_id,
				proposed_by,
				proposed_time,
				status,
				proposer_calendar_event_id,
				partner_calendar_event_id,
				created_at`,
			[scheduleId]
		);
		const row = updateResult.rows[0];
		if (!row) {
			await runQuery('ROLLBACK');
			return null;
		}

		await runQuery(
			`UPDATE activities
			 SET status = 'ready'::activity_status
			 WHERE id = $1`,
			[parseId(row.activity_id, 'schedule activity_id')]
		);

		await runQuery('COMMIT');
		return mapScheduleRow(row);
	} catch (error) {
		await runQuery('ROLLBACK');
		throw error;
	} finally {
		client.release();
	}
}

export async function getUpcomingSchedule(): Promise<Schedule | null> {
	const result = await query<ScheduleRow>(
		`SELECT
			s.id,
			s.activity_id,
			a.title AS activity_title,
			s.proposed_by,
			s.proposed_time,
			s.status,
			s.proposer_calendar_event_id,
			s.partner_calendar_event_id,
			s.created_at
		FROM schedules s
		JOIN activities a ON a.id = s.activity_id
		WHERE s.status = 'accepted'
			AND s.proposed_time > NOW()
		ORDER BY s.proposed_time ASC, s.id ASC
		LIMIT 1`
	);

	const row = result.rows[0];
	return row ? mapScheduleRow(row) : null;
}

export async function getPendingSchedules(forUserId: number): Promise<Schedule[]> {
	const result = await query<ScheduleRow>(
		`SELECT
			s.id,
			s.activity_id,
			a.title AS activity_title,
			s.proposed_by,
			s.proposed_time,
			s.status,
			s.proposer_calendar_event_id,
			s.partner_calendar_event_id,
			s.created_at
		FROM schedules s
		JOIN activities a ON a.id = s.activity_id
		WHERE s.status = 'pending'
			AND s.proposed_by != $1
		ORDER BY s.proposed_time ASC, s.id ASC`,
		[forUserId]
	);

	return result.rows.map(mapScheduleRow);
}

export async function getOutgoingSchedules(byUserId: number): Promise<Schedule[]> {
	const result = await query<ScheduleRow>(
		`SELECT
			s.id,
			s.activity_id,
			a.title AS activity_title,
			s.proposed_by,
			s.proposed_time,
			s.status,
			s.proposer_calendar_event_id,
			s.partner_calendar_event_id,
			s.created_at
		FROM schedules s
		JOIN activities a ON a.id = s.activity_id
		WHERE s.status = 'pending'
			AND s.proposed_by = $1
		ORDER BY s.proposed_time ASC, s.id ASC`,
		[byUserId]
	);

	return result.rows.map(mapScheduleRow);
}

export async function updateScheduleTime(
	scheduleId: number,
	proposedBy: number,
	proposedTime: Date | string
): Promise<Schedule | null> {
	const result = await query<ScheduleRow>(
		`UPDATE schedules
		 SET proposed_time = $1
		 WHERE id = $2
			AND proposed_by = $3
			AND status = 'pending'
		 RETURNING
			id,
			activity_id,
			proposed_by,
			proposed_time,
			status,
			proposer_calendar_event_id,
			partner_calendar_event_id,
			created_at`,
		[proposedTime, scheduleId, proposedBy]
	);

	const row = result.rows[0];
	return row ? mapScheduleRow(row) : null;
}

export async function completeOverdueSchedules(): Promise<number> {
	const result = await query<UpdatedCountRow>(
		`WITH completed AS (
			UPDATE schedules
			SET status = 'completed'
			WHERE status = 'accepted'
				AND proposed_time <= NOW()
			RETURNING activity_id
		),
		updated_activities AS (
			UPDATE activities
			SET status = CASE
					WHEN is_repeatable THEN 'ready'::activity_status
					ELSE 'done'::activity_status
				END,
				completed_at = NOW(),
				archived_at = CASE
					WHEN is_repeatable THEN NULL
					ELSE archived_at
				END
			WHERE id IN (SELECT DISTINCT activity_id FROM completed)
		)
		SELECT COUNT(*)::int AS updated_count
		FROM completed`
	);

	const row = result.rows[0];
	if (!row) {
		throw new Error('Failed to complete overdue schedules');
	}

	return Number(row.updated_count);
}
