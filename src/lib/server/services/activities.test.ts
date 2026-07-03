import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;
const TEST_PREFIX = `test-activities-service-${Date.now()}`;
const allowDestructiveDbTests = process.env.ALLOW_DESTRUCTIVE_DB_TESTS === 'true';
const FAILING_TAG_TRIGGER = `activities_fail_tag_insert_${Date.now()}`;
const FAILING_TAG_TRIGGER_FUNCTION = `${FAILING_TAG_TRIGGER}_fn`;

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
describe.skip('activities service', () => {
it('skips cleanly when DATABASE_URL is missing', () => {});
});
} else {
const [{ query }, { runMigrations }, activitiesService] = await Promise.all([
import('$lib/server/db/pool.js'),
import('$lib/server/db/migrate.js'),
import('./activities.js')
]);

const {
advanceStatus,
createActivity,
deleteActivity,
getActivities,
getActivity,
updateActivity
} = activitiesService;
const safeDatabaseUrl = databaseUrl;

async function createUser(username: string) {
const result = await query<{ id: number | string }>(
`INSERT INTO users (username, pin_hash)
 VALUES ($1, 'hash')
 RETURNING id`,
[username]
);
const row = result.rows[0];
if (!row) {
throw new Error('Failed to create test user');
}

return Number(row.id);
}

async function cleanupTestData() {
assertSafeDestructiveDbTarget(safeDatabaseUrl);
await query(`DROP TRIGGER IF EXISTS "${FAILING_TAG_TRIGGER}" ON tags`);
await query(`DROP FUNCTION IF EXISTS "${FAILING_TAG_TRIGGER_FUNCTION}"()`);
await query('DELETE FROM activities WHERE title LIKE $1', [`${TEST_PREFIX}%`]);
await query('DELETE FROM tags WHERE name LIKE $1', [`${TEST_PREFIX}%`]);
await query('DELETE FROM users WHERE username LIKE $1', [`${TEST_PREFIX}%`]);
}

async function installFailingTagInsertTrigger() {
	await query(`DROP TRIGGER IF EXISTS "${FAILING_TAG_TRIGGER}" ON tags`);
	await query(`DROP FUNCTION IF EXISTS "${FAILING_TAG_TRIGGER_FUNCTION}"()`);
	await query(`
		CREATE FUNCTION "${FAILING_TAG_TRIGGER_FUNCTION}"()
		RETURNS trigger
		LANGUAGE plpgsql
		AS $$
		BEGIN
			IF NEW.name LIKE '${TEST_PREFIX}-fail%' THEN
				RAISE EXCEPTION 'forced tag upsert failure for transaction test';
			END IF;
			RETURN NEW;
		END;
		$$
	`);
	await query(`
		CREATE TRIGGER "${FAILING_TAG_TRIGGER}"
		BEFORE INSERT ON tags
		FOR EACH ROW
		EXECUTE FUNCTION "${FAILING_TAG_TRIGGER_FUNCTION}"()
	`);
}

beforeAll(async () => {
await runMigrations();
await cleanupTestData();
});

afterEach(async () => {
await cleanupTestData();
});

describe('activities service', () => {
	it('createActivity stores tags and defaults status to scoring', async () => {
const userId = await createUser(`${TEST_PREFIX}-creator`);

const activity = await createActivity({
title: `${TEST_PREFIX}-create`,
description: 'hello',
effort_level: 'medium',
location_type: 'home',
created_by: userId,
tags: [`${TEST_PREFIX}-Focus`, `${TEST_PREFIX}-focus`, `${TEST_PREFIX}-fun`]
});

		expect(activity.status).toBe('scoring');
		expect(activity.is_repeatable).toBe(true);
		expect(activity.tags).toEqual([`${TEST_PREFIX}-focus`, `${TEST_PREFIX}-fun`]);
expect(activity.avg_score).toBe(null);
expect(activity.score_count).toBe(0);
expect(activity.my_score).toBe(null);
expect(activity.partner_score).toBe(null);

const fetched = await getActivity(activity.id);
		expect(fetched).toMatchObject({
			id: activity.id,
			title: `${TEST_PREFIX}-create`,
			status: 'scoring',
			is_repeatable: true,
			tags: [`${TEST_PREFIX}-focus`, `${TEST_PREFIX}-fun`]
		});
	});

it('getActivities supports effort/location/status/tag filters', async () => {
const userId = await createUser(`${TEST_PREFIX}-filters`);
const outdoorsTag = `${TEST_PREFIX}-outdoors`;

await createActivity({
title: `${TEST_PREFIX}-one`,
effort_level: 'high',
location_type: 'out',
status: 'done',
created_by: userId,
tags: [outdoorsTag]
});
await createActivity({
title: `${TEST_PREFIX}-two`,
effort_level: 'low',
location_type: 'home',
status: 'ready',
created_by: userId,
tags: [`${TEST_PREFIX}-quiet`]
});

const effortFiltered = await getActivities({ effort_level: 'high' });
expect(effortFiltered).toHaveLength(1);
expect(effortFiltered[0]?.title).toBe(`${TEST_PREFIX}-one`);

const locationFiltered = await getActivities({ location_type: 'home' });
expect(locationFiltered).toHaveLength(1);
expect(locationFiltered[0]?.title).toBe(`${TEST_PREFIX}-two`);

const statusFiltered = await getActivities({ status: 'done' });
expect(statusFiltered).toHaveLength(1);
expect(statusFiltered[0]?.title).toBe(`${TEST_PREFIX}-one`);

const tagFiltered = await getActivities({ tags: [outdoorsTag] });
expect(tagFiltered).toHaveLength(1);
expect(tagFiltered[0]?.title).toBe(`${TEST_PREFIX}-one`);
});

it('getActivities filters by multiple tags with AND semantics', async () => {
  const userId = await createUser(`${TEST_PREFIX}-multitag`);
  const tagA = `${TEST_PREFIX}-alpha`;
  const tagB = `${TEST_PREFIX}-beta`;

  await createActivity({
    title: `${TEST_PREFIX}-both`,
    effort_level: 'low',
    location_type: 'home',
    created_by: userId,
    tags: [tagA, tagB]
  });
  await createActivity({
    title: `${TEST_PREFIX}-only-a`,
    effort_level: 'low',
    location_type: 'home',
    created_by: userId,
    tags: [tagA]
  });
  await createActivity({
    title: `${TEST_PREFIX}-neither`,
    effort_level: 'low',
    location_type: 'home',
    created_by: userId,
    tags: []
  });

  const result = await getActivities({ tags: [tagA, tagB] });
  expect(result).toHaveLength(1);
  expect(result[0]?.title).toBe(`${TEST_PREFIX}-both`);
});

it('getActivity reports score_count correctly with multiple tags and multiple scores', async () => {
const [creatorId, scorerOneId, scorerTwoId] = await Promise.all([
createUser(`${TEST_PREFIX}-scores-creator`),
createUser(`${TEST_PREFIX}-scores-user-one`),
createUser(`${TEST_PREFIX}-scores-user-two`)
]);

const activity = await createActivity({
title: `${TEST_PREFIX}-scores`,
effort_level: 'medium',
location_type: 'home',
created_by: creatorId,
tags: [`${TEST_PREFIX}-scores-a`, `${TEST_PREFIX}-scores-b`]
});

await query(
`INSERT INTO scores (activity_id, user_id, score)
 VALUES ($1, $2, 4), ($1, $3, 8)`,
[activity.id, scorerOneId, scorerTwoId]
);

const fetched = await getActivity(activity.id);
expect(fetched?.score_count).toBe(2);
expect(fetched?.avg_score).toBe(6);
});

it('updateActivity supports partial updates and replaces tags', async () => {
const userId = await createUser(`${TEST_PREFIX}-updater`);
const activity = await createActivity({
title: `${TEST_PREFIX}-update`,
effort_level: 'low',
location_type: 'home',
created_by: userId,
tags: [`${TEST_PREFIX}-old-a`, `${TEST_PREFIX}-old-b`]
});

		const updated = await updateActivity(activity.id, {
			title: `${TEST_PREFIX}-updated`,
			description: 'changed',
			is_repeatable: false,
			tags: [`${TEST_PREFIX}-new`]
		});

expect(updated).toMatchObject({
id: activity.id,
title: `${TEST_PREFIX}-updated`,
			description: 'changed',
			effort_level: 'low',
			location_type: 'home',
			is_repeatable: false,
			tags: [`${TEST_PREFIX}-new`]
		});

const oldTags = await getActivities({ tags: [`${TEST_PREFIX}-old-a`] });
expect(oldTags).toHaveLength(0);
});

it('deleteActivity removes a row and returns false for missing rows', async () => {
const userId = await createUser(`${TEST_PREFIX}-delete`);
const activity = await createActivity({
title: `${TEST_PREFIX}-delete`,
effort_level: 'medium',
location_type: 'home',
created_by: userId
});

await expect(deleteActivity(activity.id)).resolves.toBe(true);
await expect(getActivity(activity.id)).resolves.toBe(null);
await expect(deleteActivity(activity.id)).resolves.toBe(false);
});

it('advanceStatus moves through lifecycle and returns null when missing', async () => {
const userId = await createUser(`${TEST_PREFIX}-advance`);
const activity = await createActivity({
title: `${TEST_PREFIX}-advance`,
effort_level: 'high',
location_type: 'out',
created_by: userId
});

const ready = await advanceStatus(activity.id);
expect(ready?.status).toBe('ready');
const scheduled = await advanceStatus(activity.id);
expect(scheduled?.status).toBe('scheduled');
const done = await advanceStatus(activity.id);
expect(done?.status).toBe('done');
expect(done?.completed_at).not.toBe(null);
const archived = await advanceStatus(activity.id);
expect(archived?.status).toBe('archived');
expect(archived?.archived_at).not.toBe(null);
const stillArchived = await advanceStatus(activity.id);
expect(stillArchived?.status).toBe('archived');

await expect(advanceStatus(999_999_999)).resolves.toBe(null);
});

it('createActivity rolls back inserted activity when tag writes fail', async () => {
const userId = await createUser(`${TEST_PREFIX}-create-rollback`);
await installFailingTagInsertTrigger();

await expect(
createActivity({
title: `${TEST_PREFIX}-create-rollback`,
effort_level: 'low',
location_type: 'home',
created_by: userId,
tags: [`${TEST_PREFIX}-fail-create`]
})
).rejects.toThrow('forced tag upsert failure for transaction test');

const result = await query<{ count: number }>(
'SELECT COUNT(*)::int AS count FROM activities WHERE title = $1',
[`${TEST_PREFIX}-create-rollback`]
);
expect(result.rows[0]?.count).toBe(0);
});

it('updateActivity rolls back updates when tag writes fail', async () => {
const userId = await createUser(`${TEST_PREFIX}-update-rollback`);
const activity = await createActivity({
title: `${TEST_PREFIX}-update-rollback`,
effort_level: 'medium',
location_type: 'home',
created_by: userId,
tags: [`${TEST_PREFIX}-existing`]
});

await installFailingTagInsertTrigger();

await expect(
updateActivity(activity.id, {
title: `${TEST_PREFIX}-update-rollback-new`,
tags: [`${TEST_PREFIX}-fail-update`]
})
).rejects.toThrow('forced tag upsert failure for transaction test');

const fetched = await getActivity(activity.id);
expect(fetched?.title).toBe(`${TEST_PREFIX}-update-rollback`);
expect(fetched?.tags).toEqual([`${TEST_PREFIX}-existing`]);
});

it('advanceStatus applies concurrent transitions without losing lifecycle progress', async () => {
const userId = await createUser(`${TEST_PREFIX}-advance-concurrent`);
const activity = await createActivity({
title: `${TEST_PREFIX}-advance-concurrent`,
effort_level: 'medium',
location_type: 'home',
created_by: userId
});

const [first, second] = await Promise.all([advanceStatus(activity.id), advanceStatus(activity.id)]);
const resultingStatuses = [first?.status, second?.status];
expect(resultingStatuses).toContain('ready');
expect(resultingStatuses).toContain('scheduled');

const latest = await getActivity(activity.id);
expect(latest?.status).toBe('scheduled');
expect(latest?.completed_at).toBe(null);
expect(latest?.archived_at).toBe(null);
});
});
}
