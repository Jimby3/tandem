import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { getMode } from '$lib/server/modes/index.js';
import { createSession } from '$lib/server/services/decisionEngine.js';
import { emit } from '$lib/server/socket.js';

const createDecisionSessionSchema = z.object({
	mode: z.string().min(1),
	filters: z.record(z.string(), z.unknown()).default({})
});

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

	const parsedBody = createDecisionSessionSchema.safeParse(body);
	if (!parsedBody.success) {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	let mode;
	try {
		mode = getMode(parsedBody.data.mode);
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const filters = parsedBody.data.filters;
	const items = await mode.fetchItems({ ...filters, user_id: locals.user.id });
	if (items.length < 2) {
		return json({ error: 'At least two items are required' }, { status: 422 });
	}

	const session = await createSession({
		mode: parsedBody.data.mode,
		filters,
		items
	});
	emit('decisionSessionUpdated', session);

	return json(session, { status: 201 });
};
