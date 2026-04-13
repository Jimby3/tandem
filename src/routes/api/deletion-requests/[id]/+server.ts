import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { resolveDeletionRequest } from '$lib/server/services/deletionRequests.js';
import { emit } from '$lib/server/socket.js';

const resolveDeletionRequestSchema = z.object({
status: z.enum(['approved', 'rejected'])
});

function parseRequestId(value: string) {
const id = Number(value);
return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const paramId = params.id;
	if (!paramId) {
		return json({ error: 'Invalid deletion request id' }, { status: 400 });
	}

	const requestId = parseRequestId(paramId);
	if (!requestId) {
		return json({ error: 'Invalid deletion request id' }, { status: 400 });
	}

let body: unknown;
try {
body = await request.json();
} catch {
return json({ error: 'Invalid request body' }, { status: 400 });
}

const parsedBody = resolveDeletionRequestSchema.safeParse(body);
if (!parsedBody.success) {
return json({ error: 'Invalid request body' }, { status: 400 });
}

try {
const requestRecord = await resolveDeletionRequest({
requestId,
	status: parsedBody.data.status,
	resolvedBy: locals.user.id
});
emit('deletionRequestResolved', { request: requestRecord });
return json({ request: requestRecord });
} catch (error) {
if (error instanceof Error) {
if (error.message === 'Cannot resolve your own deletion request') {
return json({ error: error.message }, { status: 403 });
}
if (error.message === 'Deletion request not found') {
return json({ error: error.message }, { status: 404 });
}
if (error.message === 'Pending deletion request not found') {
return json({ error: error.message }, { status: 409 });
}
}
throw error;
}
};
