import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';

import { query } from '$lib/server/db/pool.js';

const toggleNotificationsSchema = z.object({
	enabled: z.boolean()
});

export const PUT: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const parsedBody = toggleNotificationsSchema.safeParse(body);
	if (!parsedBody.success) {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const updateResult = await query<{ id: number }>(
		'UPDATE users SET notifications_enabled = $1 WHERE id = $2 RETURNING id',
		[
		parsedBody.data.enabled,
		locals.user.id
		]
	);
	if (!updateResult.rows[0]) {
		return json({ error: 'User not found' }, { status: 404 });
	}

	return json({ ok: true });
};
