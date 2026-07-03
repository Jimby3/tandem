import { json, type RequestHandler } from '@sveltejs/kit';

import { query } from '$lib/server/db/pool.js';

type MeRow = {
	id: number;
	username: string;
	notifications_enabled: boolean;
	has_calendar: boolean;
	partner_username: string | null;
};

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const result = await query<MeRow>(
		`SELECT
			u.id,
			u.username,
			u.notifications_enabled,
			(u.google_calendar_token IS NOT NULL) AS has_calendar,
			partner.partner_username
		 FROM users u
		 LEFT JOIN LATERAL (
			SELECT partner_user.username AS partner_username
			FROM users partner_user
			WHERE partner_user.id != u.id
				AND lower(partner_user.username) != lower(u.username)
			ORDER BY partner_user.id DESC
			LIMIT 1
		 ) partner ON TRUE
		 WHERE u.id = $1`,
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
		has_calendar: Boolean(user.has_calendar),
		partner_username: user.partner_username ?? null
	});
};
