import { error, json, type RequestHandler } from '@sveltejs/kit';

import { disconnectCalendar } from '$lib/server/services/calendar.js';

export const DELETE: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		throw error(401, 'Unauthorized');
	}

	await disconnectCalendar(locals.user.id);
	return json({ ok: true });
};
