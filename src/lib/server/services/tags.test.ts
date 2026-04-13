import { afterAll, afterEach, describe, expect, it } from 'vitest';

const databaseUrl = process.env.DATABASE_URL;

const TEST_TAG_PREFIX = 'test-tags-service-';
if (!databaseUrl) {
	describe.skip('tags service', () => {
		it('skips cleanly when DATABASE_URL is missing', () => {});
	});
} else {
	const [{ query }, { getAllTags, upsertTags }] = await Promise.all([
		import('$lib/server/db/pool.js'),
		import('./tags.js')
	]);

	async function cleanupTestTags() {
		await query(
			`DELETE FROM activity_tags
			 WHERE tag_id IN (SELECT id FROM tags WHERE name LIKE $1)`,
			[`${TEST_TAG_PREFIX}%`]
		);
		await query('DELETE FROM tags WHERE name LIKE $1', [`${TEST_TAG_PREFIX}%`]);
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
	});
}
