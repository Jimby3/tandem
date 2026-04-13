import { json, type RequestHandler } from '@sveltejs/kit';

import { getDeletionRequestsForApproval } from '$lib/server/services/deletionRequests.js';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const requests = await getDeletionRequestsForApproval(locals.user.id);
	return json(requests);
};
