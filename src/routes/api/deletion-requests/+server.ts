import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { createDeletionRequest, getPendingDeletionRequests } from '$lib/server/services/deletionRequests.js';
import { emit } from '$lib/server/socket.js';

const createDeletionRequestSchema = z.object({
activityId: z.number().int().positive()
});

export const GET: RequestHandler = async ({ locals }) => {
if (!locals.user) {
return json({ error: 'Unauthorized' }, { status: 401 });
}

const requests = await getPendingDeletionRequests();
return json({ requests });
};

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

const parsedBody = createDeletionRequestSchema.safeParse(body);
if (!parsedBody.success) {
return json({ error: 'Invalid request body' }, { status: 400 });
}

try {
const requestRecord = await createDeletionRequest({
activityId: parsedBody.data.activityId,
requestedBy: locals.user.id
});

emit('deletionRequestCreated', { request: requestRecord });
return json({ request: requestRecord }, { status: 201 });
} catch (error) {
		if (error instanceof Error && error.message === 'Pending deletion request already exists for this activity') {
			return json({ error: error.message }, { status: 409 });
		}
		if (
			error &&
			typeof error === 'object' &&
			'code' in error &&
			error.code === '23503' &&
			'constraint' in error &&
			error.constraint === 'deletion_requests_activity_id_fkey'
		) {
			return json({ error: 'Activity not found' }, { status: 404 });
		}
		throw error;
}
};
