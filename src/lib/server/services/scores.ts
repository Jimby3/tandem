import { query } from '$lib/server/db/pool.js';
import { getActivities } from './activities.js';

interface ScoreRow {
	id: number | string;
	activity_id: number | string;
	user_id: number | string;
	score: number | string;
	created_at: Date;
	updated_at: Date;
}

interface BothScoresRow {
	my_score: number | string | null;
	partner_score: number | string | null;
	submitted_count: number | string;
}

export interface Score {
	id: number;
	activity_id: number;
	user_id: number;
	score: number;
	created_at: Date;
	updated_at: Date;
}

export interface BothScoresResult {
	myScore: number | null;
	partnerScore: number | null;
	bothSubmitted: boolean;
	average: number | null;
}

function parseId(value: number | string, fieldName: string) {
	const id = Number(value);
	if (!Number.isSafeInteger(id) || id <= 0) {
		throw new Error(`Invalid ${fieldName} returned from database`);
	}
	return id;
}

function parseScore(value: number | string | null, fieldName: string) {
	if (value === null) {
		return null;
	}
	const numericValue = Number(value);
	if (!Number.isSafeInteger(numericValue) || numericValue < 1 || numericValue > 10) {
		throw new Error(`Invalid ${fieldName} returned from database`);
	}
	return numericValue;
}

function parseNonNegativeInt(value: number | string, fieldName: string) {
	const numericValue = Number(value);
	if (!Number.isSafeInteger(numericValue) || numericValue < 0) {
		throw new Error(`Invalid ${fieldName} returned from database`);
	}
	return numericValue;
}

function mapScoreRow(row: ScoreRow): Score {
	const parsedScore = parseScore(row.score, 'score score');
	if (parsedScore === null) {
		throw new Error('Invalid score score returned from database');
	}

	return {
		id: parseId(row.id, 'score id'),
		activity_id: parseId(row.activity_id, 'score activity_id'),
		user_id: parseId(row.user_id, 'score user_id'),
		score: parsedScore,
		created_at: row.created_at,
		updated_at: row.updated_at
	};
}

async function moveActivityToReadyWhenBothSubmitted(activityId: number) {
	await query(
		`WITH score_totals AS (
			SELECT COUNT(DISTINCT user_id)::int AS score_count
			FROM scores
			WHERE activity_id = $1
		)
		UPDATE activities a
		SET status = 'ready'::activity_status
		FROM score_totals st
		WHERE
			a.id = $1
			AND a.status = 'scoring'::activity_status
			AND st.score_count >= 2`,
		[activityId]
	);
}

export async function submitScore(activityId: number, userId: number, score: number): Promise<Score> {
	const result = await query<ScoreRow>(
		`INSERT INTO scores (activity_id, user_id, score)
		VALUES ($1, $2, $3)
		ON CONFLICT (activity_id, user_id)
		DO UPDATE SET score = EXCLUDED.score
		RETURNING id, activity_id, user_id, score, created_at, updated_at`,
		[activityId, userId, score]
	);

	const row = result.rows[0];
	if (!row) {
		throw new Error('Failed to submit score');
	}

	await moveActivityToReadyWhenBothSubmitted(activityId);
	return mapScoreRow(row);
}

export async function getScoresForActivity(activityId: number): Promise<Score[]> {
	const result = await query<ScoreRow>(
		`SELECT id, activity_id, user_id, score, created_at, updated_at
		FROM scores
		WHERE activity_id = $1
		ORDER BY id ASC`,
		[activityId]
	);

	return result.rows.map(mapScoreRow);
}

export async function getBothScores(
	activityId: number,
	myUserId: number,
	partnerUserId: number
): Promise<BothScoresResult> {
	const result = await query<BothScoresRow>(
		`SELECT
			MAX(CASE WHEN user_id = $2 THEN score END)::int AS my_score,
			MAX(CASE WHEN user_id = $3 THEN score END)::int AS partner_score,
			COUNT(DISTINCT CASE WHEN user_id IN ($2, $3) THEN user_id END)::int AS submitted_count
		FROM scores
		WHERE activity_id = $1`,
		[activityId, myUserId, partnerUserId]
	);

	const row = result.rows[0];
	if (!row) {
		return {
			myScore: null,
			partnerScore: null,
			bothSubmitted: false,
			average: null
		};
	}

	const myScore = parseScore(row.my_score, 'my_score');
	const partnerScore = parseScore(row.partner_score, 'partner_score');
	const submittedCount = parseNonNegativeInt(row.submitted_count, 'submitted_count');
	const bothSubmitted = submittedCount >= 2 && myScore !== null && partnerScore !== null;

	await moveActivityToReadyWhenBothSubmitted(activityId);

	if (!bothSubmitted) {
		return {
			myScore,
			partnerScore: null,
			bothSubmitted: false,
			average: null
		};
	}

	return {
		myScore,
		partnerScore,
		bothSubmitted: true,
		average: (myScore + partnerScore) / 2
	};
}

export async function getActivitiesAwaitingMyScore(userId: number) {
	const [scoringActivities, scoredActivitiesResult] = await Promise.all([
		getActivities({ status: 'scoring' }),
		query<{ activity_id: number | string }>(
			`SELECT DISTINCT activity_id
			 FROM scores
			 WHERE user_id = $1`,
			[userId]
		)
	]);

	const scoredActivityIds = new Set(
		scoredActivitiesResult.rows.map((row) => parseId(row.activity_id, 'score activity_id'))
	);

	return scoringActivities.filter((activity) => !scoredActivityIds.has(activity.id));
}
