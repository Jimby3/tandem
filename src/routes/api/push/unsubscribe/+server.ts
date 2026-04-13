import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';

import { query } from '$lib/server/db/pool.js';

const unsubscribeSchema = z.object({
	endpoint: z.string().url()
});

export const DELETE: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const parsedBody = unsubscribeSchema.safeParse(body);
	if (!parsedBody.success) {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	await query('DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2', [
		locals.user.id,
		parsedBody.data.endpoint
	]);

	return json({ ok: true });
};
