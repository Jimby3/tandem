import { json, type RequestHandler } from '@sveltejs/kit';
import { unarchiveActivity } from '$lib/server/services/activities.js';
import { emit } from '$lib/server/socket.js';

function parseActivityId(value: string) {
	const id = Number(value);
	return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function unauthorized() {
	return json({ error: 'Unauthorized' }, { status: 401 });
}

export const DELETE: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) {
		return unauthorized();
	}

	const paramId = params.id;
	if (!paramId) {
		return json({ error: 'Invalid activity id' }, { status: 400 });
	}

	const id = parseActivityId(paramId);
	if (!id) {
		return json({ error: 'Invalid activity id' }, { status: 400 });
	}

	const activity = await unarchiveActivity(id);
	if (!activity) {
		return json({ error: 'Activity not found' }, { status: 404 });
	}

	emit('activityUpdated', { activity });
	return json({ activity });
};
