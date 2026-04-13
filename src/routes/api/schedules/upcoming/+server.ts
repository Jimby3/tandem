import { json, type RequestHandler } from '@sveltejs/kit';
import { getUpcomingSchedule } from '$lib/server/services/schedules.js';

export const GET: RequestHandler = async ({ locals }) => {
if (!locals.user) {
return json({ error: 'Unauthorized' }, { status: 401 });
}

const schedule = await getUpcomingSchedule();
return json(schedule);
};
