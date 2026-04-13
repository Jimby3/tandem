import { json, type RequestHandler } from '@sveltejs/kit';
import { getOutgoingSchedules } from '$lib/server/services/schedules.js';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const outgoingSchedules = await getOutgoingSchedules(locals.user.id);
	return json(outgoingSchedules);
};
