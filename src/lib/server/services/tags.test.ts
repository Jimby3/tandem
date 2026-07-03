import { afterAll, afterEach, describe, expect, it } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;

const TEST_TAG_PREFIX = 'test-tags-service-';
const TEST_ACTIVITY_PREFIX = 'test-tags-activity-';
const TEST_USERNAME = 'test-tags-service-user';
if (!databaseUrl) {
	describe.skip('tags service', () => {
		it('skips cleanly when DATABASE_URL is missing', () => {});
	});
} else {
	const [{ query }, { deleteTag, getAllTags, renameTag, upsertTags }] = await Promise.all([
		import('$lib/server/db/pool.js'),
		import('./tags.js')
	]);

	async function cleanupTestTags() {
		await query(
			`DELETE FROM activity_tags
			 WHERE activity_id IN (SELECT id FROM activities WHERE title LIKE $1)`,
			[`${TEST_ACTIVITY_PREFIX}%`]
		);
		await query('DELETE FROM activities WHERE title LIKE $1', [`${TEST_ACTIVITY_PREFIX}%`]);
		await query(
			`DELETE FROM activity_tags
			 WHERE tag_id IN (SELECT id FROM tags WHERE name LIKE $1)`,
			[`${TEST_TAG_PREFIX}%`]
		);
		await query('DELETE FROM tags WHERE name LIKE $1', [`${TEST_TAG_PREFIX}%`]);
		await query('DELETE FROM users WHERE username = $1', [TEST_USERNAME]);
	}

	async function createTestActivity(suffix: string) {
		const userResult = await query<{ id: number | string }>(
			`INSERT INTO users (username, pin_hash)
			 VALUES ($1, 'test-hash')
			 ON CONFLICT (username) DO UPDATE SET pin_hash = EXCLUDED.pin_hash
			 RETURNING id`,
			[TEST_USERNAME]
		);
		const userRow = userResult.rows[0];
		if (!userRow) {
			throw new Error('Failed to create test user for tags service test');
		}

		const userId = Number(userRow.id);
		if (!Number.isSafeInteger(userId) || userId <= 0) {
			throw new Error('Invalid user id returned while setting up tags service test');
		}

		const result = await query<{ id: number | string }>(
			`INSERT INTO activities (title, effort_level, location_type, status, created_by_user_id)
			 VALUES ($1, 'medium', 'home', 'scoring', $2)
			 RETURNING id`,
			[`${TEST_ACTIVITY_PREFIX}${suffix}`, userId]
		);
		const row = result.rows[0];
		if (!row) {
			throw new Error('Failed to create test activity for tags service test');
		}

		return Number(row.id);
	}

	afterEach(async () => {
		await cleanupTestTags();
	});

	afterAll(async () => {
		await cleanupTestTags();
	});

	describe('tags service', () => {
		it('upsertTags normalizes names and is idempotent', async () => {
			const firstIds = await upsertTags([
				` ${TEST_TAG_PREFIX}Focus `,
				`${TEST_TAG_PREFIX}focus`,
				`${TEST_TAG_PREFIX}Deep-Work`
			]);

			expect(firstIds).toHaveLength(2);
			expect(firstIds[0]).toBeTypeOf('number');
			expect(firstIds[1]).toBeTypeOf('number');
			expect(firstIds[0]).not.toBe(firstIds[1]);

			const secondIds = await upsertTags([
				`${TEST_TAG_PREFIX}deep-work`,
				` ${TEST_TAG_PREFIX}focus `
			]);

			expect(secondIds).toEqual([firstIds[1], firstIds[0]]);

			const persisted = await query<{ name: string }>(
				'SELECT name FROM tags WHERE name LIKE $1 ORDER BY name',
				[`${TEST_TAG_PREFIX}%`]
			);
			expect(persisted.rows).toEqual([
				{ name: `${TEST_TAG_PREFIX}deep-work` },
				{ name: `${TEST_TAG_PREFIX}focus` }
			]);
		});

		it('getAllTags returns tags ordered by name', async () => {
			await upsertTags([
				`${TEST_TAG_PREFIX}zeta`,
				`${TEST_TAG_PREFIX}alpha`,
				`${TEST_TAG_PREFIX}beta`
			]);

			const tags = await getAllTags();
			const names = tags.map((tag) => tag.name);
			const sortedNames = [...names].sort((a, b) => a.localeCompare(b));

			expect(names).toEqual(sortedNames);

			const testTags = tags.filter((tag) => tag.name.startsWith(TEST_TAG_PREFIX)).map((tag) => tag.name);
			expect(testTags).toEqual([
				`${TEST_TAG_PREFIX}alpha`,
				`${TEST_TAG_PREFIX}beta`,
				`${TEST_TAG_PREFIX}zeta`
			]);
		});

		it('getAllTags includes usage_count', async () => {
			const [focusId] = await upsertTags([`${TEST_TAG_PREFIX}focus`]);
			const firstActivityId = await createTestActivity('usage-one');
			const secondActivityId = await createTestActivity('usage-two');

			await query('INSERT INTO activity_tags (activity_id, tag_id) VALUES ($1, $2)', [firstActivityId, focusId]);
			await query('INSERT INTO activity_tags (activity_id, tag_id) VALUES ($1, $2)', [secondActivityId, focusId]);

			const tags = await getAllTags();
			const focusTag = tags.find((tag) => tag.id === focusId);

			expect(focusTag?.name).toBe(`${TEST_TAG_PREFIX}focus`);
			expect(focusTag?.usage_count).toBe(2);
		});

		it('renameTag merges into an existing tag and keeps activity links', async () => {
			const [sourceTagId, targetTagId] = await upsertTags([
				`${TEST_TAG_PREFIX}source`,
				`${TEST_TAG_PREFIX}target`
			]);
			const overlapActivityId = await createTestActivity('merge-overlap');
			const sourceOnlyActivityId = await createTestActivity('merge-source-only');

			await query('INSERT INTO activity_tags (activity_id, tag_id) VALUES ($1, $2)', [overlapActivityId, sourceTagId]);
			await query('INSERT INTO activity_tags (activity_id, tag_id) VALUES ($1, $2)', [overlapActivityId, targetTagId]);
			await query('INSERT INTO activity_tags (activity_id, tag_id) VALUES ($1, $2)', [sourceOnlyActivityId, sourceTagId]);

			const merged = await renameTag(sourceTagId, `${TEST_TAG_PREFIX}target`);

			expect(merged).toEqual({
				id: targetTagId,
				name: `${TEST_TAG_PREFIX}target`,
				usage_count: 2
			});

			const sourceRow = await query('SELECT id FROM tags WHERE id = $1', [sourceTagId]);
			expect(sourceRow.rows).toHaveLength(0);

			const mergedLinks = await query<{ activity_id: number | string }>(
				'SELECT activity_id FROM activity_tags WHERE tag_id = $1 ORDER BY activity_id',
				[targetTagId]
			);
			expect(mergedLinks.rows.map((row) => Number(row.activity_id))).toEqual([
				overlapActivityId,
				sourceOnlyActivityId
			]);
		});

		it('deleteTag removes a tag and its activity links', async () => {
			const [tagId] = await upsertTags([`${TEST_TAG_PREFIX}delete-me`]);
			const activityId = await createTestActivity('delete');
			await query('INSERT INTO activity_tags (activity_id, tag_id) VALUES ($1, $2)', [activityId, tagId]);

			const removed = await deleteTag(tagId);

			expect(removed).toBe(true);

			const tagRows = await query('SELECT id FROM tags WHERE id = $1', [tagId]);
			expect(tagRows.rows).toHaveLength(0);

			const linkRows = await query('SELECT 1 FROM activity_tags WHERE tag_id = $1', [tagId]);
			expect(linkRows.rows).toHaveLength(0);
		});
	});
}
