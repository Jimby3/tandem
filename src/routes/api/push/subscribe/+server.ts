import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';

import { query } from '$lib/server/db/pool.js';

const subscribeSchema = z.object({
	endpoint: z.string().url(),
	keys: z.object({
		p256dh: z.string().min(1),
		auth: z.string().min(1)
	})
});

export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const parsedBody = subscribeSchema.safeParse(body);
	if (!parsedBody.success) {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	await query(
		`INSERT INTO push_subscriptions (user_id, endpoint, subscription_json)
		 VALUES ($1, $2, $3::jsonb)
		 ON CONFLICT (endpoint) DO UPDATE
		 SET user_id = EXCLUDED.user_id,
			subscription_json = EXCLUDED.subscription_json`,
		[locals.user.id, parsedBody.data.endpoint, JSON.stringify(parsedBody.data)]
	);

	return json({ ok: true });
};
