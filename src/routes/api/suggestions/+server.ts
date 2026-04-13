import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { query } from '$lib/server/db/pool.js';

const schema = z.object({
	body: z.string().min(1).max(2000)
});

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let parsed;
	try {
		parsed = schema.parse(await request.json());
	} catch {
		return json({ error: 'Invalid request' }, { status: 400 });
	}

	await query(
		'INSERT INTO suggestions (user_id, body) VALUES ($1, $2)',
		[locals.user.id, parsed.body]
	);

	return json({ ok: true }, { status: 201 });
};
