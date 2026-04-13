import { query } from '$lib/server/db/pool.js';

export interface Tag {
	id: number;
	name: string;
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
	const result = await query<{ id: number | string; name: string }>(
		'SELECT id, name FROM tags ORDER BY name ASC'
	);

	return result.rows.map((row) => ({
		id: parseTagId(row.id),
		name: row.name
	}));
}
