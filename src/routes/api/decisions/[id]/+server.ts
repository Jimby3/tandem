import { json, type RequestHandler } from '@sveltejs/kit';
import { getSession } from '$lib/server/services/decisionEngine.js';

function parseDecisionId(value: string) {
	const id = Number(value);
	return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const paramId = params.id;
	if (!paramId) {
		return json({ error: 'Invalid decision id' }, { status: 400 });
	}

	const sessionId = parseDecisionId(paramId);
	if (!sessionId) {
		return json({ error: 'Invalid decision id' }, { status: 400 });
	}

	try {
		const session = await getSession(sessionId);
		return json(session);
	} catch (error) {
		if (error instanceof Error && error.message === 'Decision session not found') {
			return json({ error: error.message }, { status: 404 });
		}

		throw error;
	}
};
