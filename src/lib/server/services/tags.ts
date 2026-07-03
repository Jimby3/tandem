import { pool, query } from '$lib/server/db/pool.js';

export interface Tag {
	id: number;
	name: string;
	usage_count: number;
}

function normalizeTagName(name: string) {
	return name.trim().toLowerCase();
}

function parseTagId(rawId: number | string) {
	const id = Number(rawId);

	if (!Number.isSafeInteger(id) || id <= 0) {
		throw new Error('Invalid tag id returned from database');
	}

	return id;
}

function parseUsageCount(rawCount: number | string) {
	const usageCount = Number(rawCount);
	if (!Number.isSafeInteger(usageCount) || usageCount < 0) {
		throw new Error('Invalid tag usage_count returned from database');
	}

	return usageCount;
}

function mapTagRow(row: { id: number | string; name: string; usage_count: number | string }): Tag {
	return {
		id: parseTagId(row.id),
		name: row.name,
		usage_count: parseUsageCount(row.usage_count)
	};
}

async function getTagById(id: number, runQuery: typeof query = query): Promise<Tag | null> {
	const result = await runQuery<{ id: number | string; name: string; usage_count: number | string }>(
		`SELECT t.id, t.name, COUNT(at.activity_id)::int AS usage_count
		 FROM tags t
		 LEFT JOIN activity_tags at ON at.tag_id = t.id
		 WHERE t.id = $1
		 GROUP BY t.id`,
		[id]
	);

	const row = result.rows[0];
	return row ? mapTagRow(row) : null;
}

export async function upsertTags(names: string[], runQuery: typeof query = query): Promise<number[]> {
	const normalizedNames = [...new Set(names.map(normalizeTagName).filter((name) => name.length > 0))];
	const ids: number[] = [];

	for (const name of normalizedNames) {
		const result = await runQuery<{ id: number | string }>(
			`INSERT INTO tags (name)
			 VALUES ($1)
			 ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
			 RETURNING id`,
			[name]
		);
		const row = result.rows[0];

		if (!row) {
			throw new Error(`Failed to upsert tag "${name}": database did not return RETURNING id row`);
		}

		ids.push(parseTagId(row.id));
	}

	return ids;
}

export async function getAllTags(): Promise<Tag[]> {
	const result = await query<{ id: number | string; name: string; usage_count: number | string }>(
		`SELECT t.id, t.name, COUNT(at.activity_id)::int AS usage_count
		 FROM tags t
		 LEFT JOIN activity_tags at ON at.tag_id = t.id
		 GROUP BY t.id
		 ORDER BY t.name ASC`
	);

	return result.rows.map(mapTagRow);
}

export async function renameTag(id: number, nextName: string): Promise<Tag | null> {
	const normalizedName = normalizeTagName(nextName);
	if (!normalizedName) {
		throw new Error('Tag name cannot be empty');
	}

	const client = await pool.connect();
	const runQuery: typeof query = (text, values) => client.query(text, values);
	let resultingTagId: number;

	try {
		await runQuery('BEGIN');

		const currentTagResult = await runQuery<{ id: number | string }>('SELECT id FROM tags WHERE id = $1 FOR UPDATE', [
			id
		]);
		const currentTag = currentTagResult.rows[0];
		if (!currentTag) {
			await runQuery('ROLLBACK');
			return null;
		}

		const existingTagResult = await runQuery<{ id: number | string }>('SELECT id FROM tags WHERE name = $1 FOR UPDATE', [
			normalizedName
		]);
		const existingTag = existingTagResult.rows[0];

		if (existingTag && parseTagId(existingTag.id) !== id) {
			const existingTagId = parseTagId(existingTag.id);
			await runQuery(
				`INSERT INTO activity_tags (activity_id, tag_id)
				 SELECT activity_id, $1
				 FROM activity_tags
				 WHERE tag_id = $2
				 ON CONFLICT (activity_id, tag_id) DO NOTHING`,
				[existingTagId, id]
			);
			await runQuery('DELETE FROM activity_tags WHERE tag_id = $1', [id]);
			await runQuery('DELETE FROM tags WHERE id = $1', [id]);
			resultingTagId = existingTagId;
		} else {
			await runQuery('UPDATE tags SET name = $1 WHERE id = $2', [normalizedName, id]);
			resultingTagId = id;
		}

		await runQuery('COMMIT');
	} catch (error) {
		await runQuery('ROLLBACK');
		throw error;
	} finally {
		client.release();
	}

	return getTagById(resultingTagId);
}

export async function deleteTag(id: number): Promise<boolean> {
	const client = await pool.connect();
	const runQuery: typeof query = (text, values) => client.query(text, values);

	try {
		await runQuery('BEGIN');

		const existing = await runQuery<{ id: number | string }>('SELECT id FROM tags WHERE id = $1 FOR UPDATE', [id]);
		if (!existing.rows[0]) {
			await runQuery('ROLLBACK');
			return false;
		}

		await runQuery('DELETE FROM activity_tags WHERE tag_id = $1', [id]);
		await runQuery('DELETE FROM tags WHERE id = $1', [id]);
		await runQuery('COMMIT');
		return true;
	} catch (error) {
		await runQuery('ROLLBACK');
		throw error;
	} finally {
		client.release();
	}
}
