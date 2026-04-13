import { json, type RequestHandler } from '@sveltejs/kit';

import { getActivitiesAwaitingMyScore } from '$lib/server/services/scores.js';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const activities = await getActivitiesAwaitingMyScore(locals.user.id);
	return json(activities);
};
