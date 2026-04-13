import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;
const TEST_PREFIX = `test-decision-engine-service-${Date.now()}`;
const allowDestructiveDbTests = process.env.ALLOW_DESTRUCTIVE_DB_TESTS === 'true';

function isTestLikeDatabaseName(name: string) {
return /^(?:test(?:[-_.].*)?|.*[-_.]test(?:[-_.].*)?)$/i.test(name);
}

function assertSafeDestructiveDbTarget(urlString: string) {
const url = new URL(urlString);
const hostname = url.hostname.toLowerCase();
const databaseName = decodeURIComponent(url.pathname.replace(/^\/+/, '')).toLowerCase();
const safeHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

if (!safeHosts.has(hostname)) {
throw new Error(`Unsafe DATABASE_URL host for destructive tests: ${url.hostname}`);
}

if (databaseName === 'tandem' && !allowDestructiveDbTests) {
throw new Error('Unsafe DATABASE_URL database for destructive tests: tandem requires ALLOW_DESTRUCTIVE_DB_TESTS=true');
}

if (databaseName !== 'tandem' && !isTestLikeDatabaseName(databaseName)) {
throw new Error(`Unsafe DATABASE_URL database for destructive tests: ${databaseName}`);
}
}

if (!databaseUrl) {
describe.skip('decision engine service', () => {
it('skips cleanly when DATABASE_URL is missing', () => {});
});
} else {
const [{ query }, { runMigrations }, decisionEngineService] = await Promise.all([
import('$lib/server/db/pool.js'),
import('$lib/server/db/migrate.js'),
import('./decisionEngine.js')
]);
const { castVote, createSession, getCurrentPair, getSession } = decisionEngineService;
const safeDatabaseUrl = databaseUrl;

async function cleanupTestData() {
assertSafeDestructiveDbTarget(safeDatabaseUrl);
await query('DELETE FROM decision_sessions WHERE mode LIKE $1', [`${TEST_PREFIX}%`]);
}

beforeAll(async () => {
await runMigrations();
await cleanupTestData();
});

afterEach(async () => {
await cleanupTestData();
});

describe('decision engine service', () => {
it('createSession inserts session and decision item rows', async () => {
const session = await createSession({
mode: `${TEST_PREFIX}-insert`,
filters: { effort_level: 'low' },
items: [
{ item_id: 101, item_data: { title: `${TEST_PREFIX}-a` } },
{ item_id: 102, item_data: { title: `${TEST_PREFIX}-b` } },
{ item_id: 103, item_data: { title: `${TEST_PREFIX}-c` } }
]
});

expect(session.status).toBe('active');
expect(session.items).toHaveLength(3);

const persistedSession = await query<{ mode: string; status: string }>(
'SELECT mode, status FROM decision_sessions WHERE id = $1',
[session.id]
);
expect(persistedSession.rows[0]).toEqual({ mode: `${TEST_PREFIX}-insert`, status: 'active' });

const persistedItems = await query<{ count: number }>(
'SELECT COUNT(*)::int AS count FROM decision_items WHERE session_id = $1',
[session.id]
);
expect(persistedItems.rows[0]?.count).toBe(3);
});

it('getCurrentPair returns two un-eliminated items from the current round', async () => {
const session = await createSession({
mode: `${TEST_PREFIX}-pairing`,
items: [
{ item_id: 201, item_data: { title: `${TEST_PREFIX}-1` } },
{ item_id: 202, item_data: { title: `${TEST_PREFIX}-2` } },
{ item_id: 203, item_data: { title: `${TEST_PREFIX}-3` } },
{ item_id: 204, item_data: { title: `${TEST_PREFIX}-4` } }
]
});

const firstPair = await getCurrentPair(session.id);
expect(firstPair).toHaveLength(2);

await castVote({
sessionId: session.id,
winnerItemId: firstPair[0].id,
loserItemId: firstPair[1].id
});
await castVote({
sessionId: session.id,
winnerItemId: firstPair[0].id,
loserItemId: firstPair[1].id
});

const secondPair = await getCurrentPair(session.id);
expect(secondPair).toHaveLength(2);
expect(secondPair[0]?.round).toBe(1);
expect(secondPair[1]?.round).toBe(1);
expect(secondPair.map((item) => item.id)).not.toContain(firstPair[1].id);
});

it('castVote increments votes and only eliminates after two votes for the same winner', async () => {
const session = await createSession({
mode: `${TEST_PREFIX}-vote-progression`,
items: [
{ item_id: 301, item_data: { title: `${TEST_PREFIX}-winner` } },
{ item_id: 302, item_data: { title: `${TEST_PREFIX}-loser` } }
]
});
const [winner, loser] = await getCurrentPair(session.id);

await castVote({ sessionId: session.id, winnerItemId: winner.id, loserItemId: loser.id });
let rows = await query<{ id: number; votes: number; round: number; eliminated: boolean }>(
`SELECT id, votes, round, eliminated
 FROM decision_items
 WHERE id IN ($1, $2)
 ORDER BY id ASC`,
[winner.id, loser.id]
);
const winnerAfterFirstVote = rows.rows.find((row) => Number(row.id) === winner.id);
const loserAfterFirstVote = rows.rows.find((row) => Number(row.id) === loser.id);
expect(winnerAfterFirstVote).toMatchObject({ votes: 1, round: 1, eliminated: false });
expect(loserAfterFirstVote).toMatchObject({ votes: 0, round: 1, eliminated: false });

await castVote({ sessionId: session.id, winnerItemId: winner.id, loserItemId: loser.id });
rows = await query<{ id: number; votes: number; round: number; eliminated: boolean }>(
`SELECT id, votes, round, eliminated
 FROM decision_items
 WHERE id IN ($1, $2)
 ORDER BY id ASC`,
[winner.id, loser.id]
);
const winnerAfterSecondVote = rows.rows.find((row) => Number(row.id) === winner.id);
const loserAfterSecondVote = rows.rows.find((row) => Number(row.id) === loser.id);
expect(winnerAfterSecondVote).toMatchObject({ votes: 0, round: 2, eliminated: false });
expect(loserAfterSecondVote).toMatchObject({ votes: 0, round: 1, eliminated: true });
});

it('castVote completes the session and getSession returns winner_data when one remains', async () => {
const session = await createSession({
mode: `${TEST_PREFIX}-completion`,
items: [
{ item_id: 401, item_data: { title: `${TEST_PREFIX}-champion` } },
{ item_id: 402, item_data: { title: `${TEST_PREFIX}-runner-up` } }
]
});
const [winner, loser] = await getCurrentPair(session.id);

await castVote({ sessionId: session.id, winnerItemId: winner.id, loserItemId: loser.id });
await castVote({ sessionId: session.id, winnerItemId: winner.id, loserItemId: loser.id });

const completedSession = await getSession(session.id);
expect(completedSession.status).toBe('complete');
expect(completedSession.winner_data).toEqual(winner.item_data);
expect(completedSession.items.filter((item) => !item.eliminated)).toHaveLength(1);
});
});
}
