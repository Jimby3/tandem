import type pg from 'pg';
import { pool, query } from '$lib/server/db/pool.js';
import { deleteActivityWithQuery } from './activities.js';

export type DeletionRequestStatus = 'pending' | 'approved' | 'rejected';
export type ResolvedDeletionRequestStatus = 'approved' | 'rejected';

interface DeletionRequestRow {
id: number | string;
activity_id: number | string;
requested_by_user_id: number | string;
status: DeletionRequestStatus;
created_at: Date;
activity_title?: string;
}

export interface DeletionRequest {
id: number;
activity_id: number;
requested_by: number;
status: DeletionRequestStatus;
created_at: Date;
activity_title?: string;
}

type QueryExecutor = <T extends pg.QueryResultRow = pg.QueryResultRow>(
	text: string,
	values?: unknown[]
) => Promise<pg.QueryResult<T>>;

function parseId(value: number | string, fieldName: string) {
const numericValue = Number(value);
if (!Number.isSafeInteger(numericValue) || numericValue <= 0) {
throw new Error(`Invalid ${fieldName} returned from database`);
}
return numericValue;
}

function mapDeletionRequestRow(row: DeletionRequestRow): DeletionRequest {
return {
id: parseId(row.id, 'deletion request id'),
activity_id: parseId(row.activity_id, 'deletion request activity_id'),
requested_by: parseId(row.requested_by_user_id, 'deletion request requested_by_user_id'),
status: row.status,
created_at: row.created_at,
activity_title: row.activity_title
};
}

export async function createDeletionRequest(input: {
activityId: number;
requestedBy: number;
}): Promise<DeletionRequest> {
	let insertResult: pg.QueryResult<DeletionRequestRow>;
	try {
		insertResult = await query<DeletionRequestRow>(
			`INSERT INTO deletion_requests (activity_id, requested_by_user_id)
			 VALUES ($1, $2)
			 RETURNING id, activity_id, requested_by_user_id, status, created_at`,
			[input.activityId, input.requestedBy]
		);
	} catch (error) {
		if (
			error &&
			typeof error === 'object' &&
			'code' in error &&
			error.code === '23505' &&
			'constraint' in error &&
			error.constraint === 'idx_deletion_requests_pending_activity'
		) {
			throw new Error('Pending deletion request already exists for this activity');
		}
		throw error;
	}

const row = insertResult.rows[0];
if (!row) {
throw new Error('Failed to create deletion request');
}

return mapDeletionRequestRow(row);
}

export async function getPendingDeletionRequests(): Promise<DeletionRequest[]> {
const result = await query<DeletionRequestRow>(
`SELECT dr.id, dr.activity_id, dr.requested_by_user_id, dr.status, dr.created_at, a.title AS activity_title
 FROM deletion_requests dr
 JOIN activities a ON a.id = dr.activity_id
 WHERE dr.status = 'pending'
 ORDER BY dr.created_at ASC, dr.id ASC`
);

return result.rows.map(mapDeletionRequestRow);
}

export async function getDeletionRequestsForApproval(userId: number): Promise<DeletionRequest[]> {
	const result = await query<DeletionRequestRow>(
		`SELECT dr.id, dr.activity_id, dr.requested_by_user_id, dr.status, dr.created_at, a.title AS activity_title
		 FROM deletion_requests dr
		 JOIN activities a ON a.id = dr.activity_id
		 WHERE dr.status = 'pending'
		 AND dr.requested_by_user_id != $1
		 ORDER BY dr.created_at DESC, dr.id DESC`,
		[userId]
	);

	return result.rows.map(mapDeletionRequestRow);
}

export async function getMyDeletionRequests(userId: number): Promise<DeletionRequest[]> {
	const result = await query<DeletionRequestRow>(
		`SELECT dr.id, dr.activity_id, dr.requested_by_user_id, dr.status, dr.created_at, a.title AS activity_title
		 FROM deletion_requests dr
		 JOIN activities a ON a.id = dr.activity_id
		 WHERE dr.status = 'pending'
		 AND dr.requested_by_user_id = $1
		 ORDER BY dr.created_at DESC, dr.id DESC`,
		[userId]
	);

	return result.rows.map(mapDeletionRequestRow);
}

export async function resolveDeletionRequest(input: {
requestId: number;
status: ResolvedDeletionRequestStatus;
resolvedBy: number;
}): Promise<DeletionRequest> {
const client = await pool.connect();
const runQuery: QueryExecutor = (text, values) => client.query(text, values);

try {
await runQuery('BEGIN');

const lockedResult = await runQuery<DeletionRequestRow>(
`SELECT id, activity_id, requested_by_user_id, status, created_at
 FROM deletion_requests
 WHERE id = $1
 FOR UPDATE`,
[input.requestId]
);

const lockedRow = lockedResult.rows[0];
if (!lockedRow) {
throw new Error('Deletion request not found');
}

if (lockedRow.status !== 'pending') {
throw new Error('Pending deletion request not found');
}

if (parseId(lockedRow.requested_by_user_id, 'deletion request requested_by_user_id') === input.resolvedBy) {
throw new Error('Cannot resolve your own deletion request');
}

const updateResult = await runQuery<DeletionRequestRow>(
`UPDATE deletion_requests
 SET status = $2
 WHERE id = $1
 AND status = 'pending'
 AND requested_by_user_id <> $3
 RETURNING id, activity_id, requested_by_user_id, status, created_at`,
[input.requestId, input.status, input.resolvedBy]
);

const updatedRow = updateResult.rows[0];
if (!updatedRow) {
throw new Error('Pending deletion request not found');
}

if (input.status === 'approved') {
const deleted = await deleteActivityWithQuery(
parseId(updatedRow.activity_id, 'deletion request activity_id'),
runQuery
);
if (!deleted) {
throw new Error('Failed to delete activity for approved deletion request');
}
}

await runQuery('COMMIT');
return mapDeletionRequestRow(updatedRow);
} catch (error) {
await runQuery('ROLLBACK');
throw error;
} finally {
client.release();
}
}
