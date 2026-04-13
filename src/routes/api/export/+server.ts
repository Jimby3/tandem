import { json, type RequestHandler } from '@sveltejs/kit';

import { pool } from '$lib/server/db/pool.js';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const client = await pool.connect();
	try {
		await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');

		const activitiesRes = await client.query(
			`SELECT a.*,
			        COALESCE(ARRAY_AGG(DISTINCT t.name) FILTER (WHERE t.name IS NOT NULL), ARRAY[]::text[]) AS tags
			 FROM activities a
			 LEFT JOIN activity_tags at ON at.activity_id = a.id
			 LEFT JOIN tags t ON t.id = at.tag_id
			 GROUP BY a.id
			 ORDER BY a.created_at, a.id`
		);
		const tagsRes = await client.query('SELECT * FROM tags ORDER BY name, id');
		const scoresRes = await client.query('SELECT * FROM scores ORDER BY created_at, id');
		const schedulesRes = await client.query(
			`SELECT s.*, a.title AS activity_title
			 FROM schedules s
			 JOIN activities a ON a.id = s.activity_id
			 ORDER BY s.created_at, s.id`
		);

		await client.query('COMMIT');

		const exportedAt = new Date().toISOString();
		const exportData = {
			exported_at: exportedAt,
			version: 1,
			activities: activitiesRes.rows,
			tags: tagsRes.rows,
			scores: scoresRes.rows,
			schedules: schedulesRes.rows
		};

		const filename = `tandem-export-${exportedAt.slice(0, 10)}.json`;
		return new Response(JSON.stringify(exportData, null, 2), {
			headers: {
				'content-type': 'application/json',
				'content-disposition': `attachment; filename="${filename}"`
			}
		});
	} catch (error) {
		await client.query('ROLLBACK');
		throw error;
	} finally {
		client.release();
	}
};
