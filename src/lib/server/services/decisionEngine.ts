import type { DecisionItem, DecisionSession } from '$lib/types';
import type pg from 'pg';
import { pool, query } from '$lib/server/db/pool.js';

interface DecisionSessionRow {
id: number | string;
mode: string;
filters: Record<string, unknown>;
status: 'active' | 'complete';
winner_data: Record<string, unknown> | null;
created_at: Date;
}

interface DecisionItemRow {
id: number | string;
session_id: number | string;
mode: string;
item_id: number | string | null;
item_data: Record<string, unknown>;
round: number | string;
votes: number | string;
eliminated: boolean;
}

interface RoundCountRow {
round: number | string;
count: number | string;
}

type QueryExecutor = <T extends pg.QueryResultRow = pg.QueryResultRow>(
text: string,
values?: unknown[]
) => Promise<pg.QueryResult<T>>;

export interface CreateDecisionSessionInput {
mode: string;
filters?: Record<string, unknown>;
items: Array<{
item_id?: number | null;
item_data: Record<string, unknown>;
}>;
}

export interface CastVoteInput {
sessionId: number;
winnerItemId: number;
loserItemId: number;
}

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

function parseSessionStatus(value: string): DecisionSession['status'] {
if (value !== 'active' && value !== 'complete') {
throw new Error(`Invalid session status returned from database: ${value}`);
}
return value;
}

function mapDecisionItemRow(row: DecisionItemRow): DecisionItem {
return {
id: parseId(row.id, 'decision item id'),
session_id: parseId(row.session_id, 'decision item session_id'),
mode: row.mode,
item_id: row.item_id === null ? null : parseId(row.item_id, 'decision item item_id'),
item_data: row.item_data,
round: parseNonNegativeInt(row.round, 'decision item round'),
votes: parseNonNegativeInt(row.votes, 'decision item votes'),
eliminated: row.eliminated
};
}

function mapDecisionSessionRow(row: DecisionSessionRow, items: DecisionItem[]): DecisionSession {
return {
id: parseId(row.id, 'decision session id'),
mode: row.mode,
filters: row.filters,
status: parseSessionStatus(row.status),
winner_data: row.winner_data,
created_at: row.created_at,
items
};
}

async function normalizeBracketRounds(sessionId: number, runQuery: QueryExecutor = query) {
while (true) {
const result = await runQuery<RoundCountRow>(
`SELECT round, COUNT(*)::int AS count
 FROM decision_items
 WHERE session_id = $1
AND eliminated = FALSE
 GROUP BY round
 ORDER BY round ASC`,
[sessionId]
);
if (result.rows.length <= 1) {
return;
}

const firstRound = result.rows[0];
if (!firstRound) {
return;
}

const firstRoundCount = parseNonNegativeInt(firstRound.count, 'round count');
if (firstRoundCount >= 2) {
return;
}

const firstRoundNumber = parseNonNegativeInt(firstRound.round, 'round number');
const loneItemResult = await runQuery<{ id: number | string }>(
`SELECT id
 FROM decision_items
 WHERE session_id = $1
AND eliminated = FALSE
AND round = $2
 ORDER BY id ASC
 LIMIT 1`,
[sessionId, firstRoundNumber]
);
const loneItem = loneItemResult.rows[0];
if (!loneItem) {
throw new Error('Failed to normalize bracket rounds: lone item not found');
}

	const promotionResult = await runQuery(
	`UPDATE decision_items
	 SET round = $2,
	 votes = 0
	 WHERE id = $1
	AND eliminated = FALSE`,
	[parseId(loneItem.id, 'lone decision item id'), firstRoundNumber + 1]
	);
	if (promotionResult.rowCount !== 1) {
		throw new Error('Failed to normalize bracket rounds: lone item promotion did not update exactly one row');
	}
}
}

async function maybeCompleteSession(sessionId: number, runQuery: QueryExecutor = query) {
const remainingResult = await runQuery<DecisionItemRow>(
`SELECT id, session_id, mode, item_id, item_data, round, votes, eliminated
 FROM decision_items
 WHERE session_id = $1
AND eliminated = FALSE
 ORDER BY id ASC`,
[sessionId]
);

if (remainingResult.rows.length === 1) {
const winner = remainingResult.rows[0];
await runQuery(
`UPDATE decision_sessions
 SET status = 'complete',
 winner_data = $2
 WHERE id = $1
AND status != 'complete'`,
[sessionId, winner.item_data]
);
}
}

export async function createSession(input: CreateDecisionSessionInput): Promise<DecisionSession> {
if (!input.mode.trim()) {
throw new Error('Decision session mode is required');
}
if (!Array.isArray(input.items) || input.items.length < 2) {
throw new Error('Decision session requires at least two items');
}

for (const [index, item] of input.items.entries()) {
if (!item || typeof item.item_data !== 'object' || item.item_data === null) {
throw new Error(`Decision item at index ${index} has invalid item_data`);
}
}

const client = await pool.connect();
const runQuery: QueryExecutor = (text, values) => client.query(text, values);
let sessionId: number;
const filters = input.filters ?? {};

try {
await runQuery('BEGIN');
const sessionInsertResult = await runQuery<DecisionSessionRow>(
`INSERT INTO decision_sessions (mode, filters)
 VALUES ($1, $2)
 RETURNING id`,
[input.mode, filters]
);
const insertedSession = sessionInsertResult.rows[0];
if (!insertedSession) {
throw new Error('Failed to create decision session');
}
sessionId = parseId(insertedSession.id, 'created decision session id');

for (const item of input.items) {
await runQuery(
`INSERT INTO decision_items (session_id, mode, item_id, item_data, round, votes, eliminated)
 VALUES ($1, $2, $3, $4, 1, 0, FALSE)`,
[sessionId, input.mode, item.item_id ?? null, item.item_data]
);
}
await runQuery('COMMIT');
} catch (error) {
await runQuery('ROLLBACK');
throw error;
} finally {
client.release();
}

return getSession(sessionId);
}

export async function getSession(sessionId: number): Promise<DecisionSession> {
const sessionResult = await query<DecisionSessionRow>(
`SELECT id, mode, filters, status, winner_data, created_at
 FROM decision_sessions
 WHERE id = $1`,
[sessionId]
);
const sessionRow = sessionResult.rows[0];
if (!sessionRow) {
throw new Error('Decision session not found');
}

const itemsResult = await query<DecisionItemRow>(
`SELECT id, session_id, mode, item_id, item_data, round, votes, eliminated
 FROM decision_items
 WHERE session_id = $1
 ORDER BY round ASC, id ASC`,
[sessionId]
);

return mapDecisionSessionRow(sessionRow, itemsResult.rows.map(mapDecisionItemRow));
}

export async function getCurrentPair(sessionId: number): Promise<[DecisionItem, DecisionItem]> {
const client = await pool.connect();
const runQuery: QueryExecutor = (text, values) => client.query(text, values);

try {
await runQuery('BEGIN');
const sessionResult = await runQuery<DecisionSessionRow>(
`SELECT id, mode, filters, status, winner_data, created_at
 FROM decision_sessions
 WHERE id = $1
 FOR UPDATE`,
[sessionId]
);
const sessionRow = sessionResult.rows[0];
if (!sessionRow) {
throw new Error('Decision session not found');
}
if (sessionRow.status === 'complete') {
throw new Error('Decision session is already complete');
}

	await normalizeBracketRounds(sessionId, runQuery);
	await maybeCompleteSession(sessionId, runQuery);

	const latestSessionStatusResult = await runQuery<{ status: string }>(
		`SELECT status
		 FROM decision_sessions
		 WHERE id = $1`,
		[sessionId]
	);
	const latestSessionStatus = latestSessionStatusResult.rows[0]?.status;
	if (latestSessionStatus === 'complete') {
		throw new Error('Decision session is already complete');
	}

	const currentRoundResult = await runQuery<RoundCountRow>(
`SELECT round, COUNT(*)::int AS count
 FROM decision_items
 WHERE session_id = $1
AND eliminated = FALSE
 GROUP BY round
 HAVING COUNT(*) >= 2
 ORDER BY round ASC
 LIMIT 1`,
[sessionId]
);
const currentRound = currentRoundResult.rows[0];
if (!currentRound) {
throw new Error('No decision pair available for the current round');
}

const round = parseNonNegativeInt(currentRound.round, 'current round');
const pairResult = await runQuery<DecisionItemRow>(
`SELECT id, session_id, mode, item_id, item_data, round, votes, eliminated
 FROM decision_items
 WHERE session_id = $1
AND eliminated = FALSE
AND round = $2
 ORDER BY id ASC
 LIMIT 2`,
[sessionId, round]
);
if (pairResult.rows.length < 2) {
throw new Error('Failed to load a full decision pair from current round');
}

await runQuery('COMMIT');
return [mapDecisionItemRow(pairResult.rows[0]), mapDecisionItemRow(pairResult.rows[1])];
} catch (error) {
await runQuery('ROLLBACK');
throw error;
} finally {
client.release();
}
}

export async function castVote(input: CastVoteInput): Promise<DecisionSession> {
if (input.winnerItemId === input.loserItemId) {
throw new Error('Winner and loser items must be different');
}

const client = await pool.connect();
const runQuery: QueryExecutor = (text, values) => client.query(text, values);

try {
await runQuery('BEGIN');
const sessionResult = await runQuery<DecisionSessionRow>(
`SELECT id, mode, filters, status, winner_data, created_at
 FROM decision_sessions
 WHERE id = $1
 FOR UPDATE`,
[input.sessionId]
);
const session = sessionResult.rows[0];
if (!session) {
throw new Error('Decision session not found');
}
if (session.status === 'complete') {
throw new Error('Decision session is already complete');
}

await normalizeBracketRounds(input.sessionId, runQuery);

const pairResult = await runQuery<DecisionItemRow>(
`SELECT id, session_id, mode, item_id, item_data, round, votes, eliminated
 FROM decision_items
 WHERE session_id = $1
AND id IN ($2, $3)
AND eliminated = FALSE
 FOR UPDATE`,
[input.sessionId, input.winnerItemId, input.loserItemId]
);
if (pairResult.rows.length !== 2) {
throw new Error('Winner or loser item not found in active decision session');
}

const winnerRow = pairResult.rows.find((row) => parseId(row.id, 'decision item id') === input.winnerItemId);
const loserRow = pairResult.rows.find((row) => parseId(row.id, 'decision item id') === input.loserItemId);
if (!winnerRow || !loserRow) {
throw new Error('Winner or loser item not found in active decision session');
}

const winnerRound = parseNonNegativeInt(winnerRow.round, 'winner round');
const loserRound = parseNonNegativeInt(loserRow.round, 'loser round');
if (winnerRound !== loserRound) {
throw new Error('Winner and loser must be from the same round');
}

const voteUpdateResult = await runQuery<{ votes: number | string }>(
`UPDATE decision_items
 SET votes = votes + 1
 WHERE id = $1
 RETURNING votes`,
[input.winnerItemId]
);
const voteRow = voteUpdateResult.rows[0];
if (!voteRow) {
throw new Error('Failed to cast vote: winner item update returned no row');
}

const winnerVotes = parseNonNegativeInt(voteRow.votes, 'winner votes');
if (winnerVotes >= 2) {
await runQuery(
`UPDATE decision_items
 SET eliminated = TRUE,
 votes = 0
 WHERE id = $1`,
[input.loserItemId]
);
await runQuery(
`UPDATE decision_items
 SET round = round + 1,
 votes = 0
 WHERE id = $1`,
[input.winnerItemId]
);
}

await normalizeBracketRounds(input.sessionId, runQuery);
await maybeCompleteSession(input.sessionId, runQuery);
await runQuery('COMMIT');
} catch (error) {
await runQuery('ROLLBACK');
throw error;
} finally {
client.release();
}

return getSession(input.sessionId);
}
