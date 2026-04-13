import { json, type RequestHandler } from '@sveltejs/kit';
import { getPendingSchedules } from '$lib/server/services/schedules.js';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const pendingSchedules = await getPendingSchedules(locals.user.id);
	return json(pendingSchedules);
};
