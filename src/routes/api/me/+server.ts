import { json, type RequestHandler } from '@sveltejs/kit';

import { query } from '$lib/server/db/pool.js';

type MeRow = {
	id: number;
	username: string;
	notifications_enabled: boolean;
	has_calendar: boolean;
};

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const result = await query<MeRow>(
		`SELECT
			id,
			username,
			notifications_enabled,
			(google_calendar_token IS NOT NULL) AS has_calendar
		 FROM users
		 WHERE id = $1`,
		[locals.user.id]
	);
	const user = result.rows[0];
	if (!user) {
		return json({ error: 'User not found' }, { status: 404 });
	}

	return json({
		id: user.id,
		username: user.username,
		notifications_enabled: user.notifications_enabled,
		has_calendar: Boolean(user.has_calendar)
	});
};
