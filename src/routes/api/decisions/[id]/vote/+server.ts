import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { getMode } from '$lib/server/modes/index.js';
import { castVote, getCurrentPair } from '$lib/server/services/decisionEngine.js';
import { emit } from '$lib/server/socket.js';

const castVoteSchema = z.object({
	item_id: z.number().int().positive()
});

const conflictErrors = new Set([
	'Decision session is already complete',
	'No decision pair available for the current round',
	'Winner or loser item not found in active decision session',
	'Winner and loser must be from the same round'
]);

function parseDecisionId(value: string) {
	const id = Number(value);
	return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export const POST: RequestHandler = async ({ locals, params, request }) => {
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

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const parsedBody = castVoteSchema.safeParse(body);
	if (!parsedBody.success) {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	try {
		const currentPair = await getCurrentPair(sessionId);
		const winner = currentPair.find((item) => item.id === parsedBody.data.item_id);
		if (!winner) {
			return json({ error: 'Item is not in current decision pair' }, { status: 400 });
		}

		const loser = currentPair.find((item) => item.id !== winner.id);
		if (!loser) {
			return json({ error: 'Item is not in current decision pair' }, { status: 400 });
		}

		const session = await castVote({
			sessionId,
			winnerItemId: winner.id,
			loserItemId: loser.id
		});

		if (session.status === 'complete') {
			const mode = getMode(session.mode);
			const completedWinner = session.items.find((item) => !item.eliminated) ?? winner;
			await mode.onWinner(completedWinner);
			emit('decisionSessionComplete', session);
		} else {
			const nextPair = await getCurrentPair(sessionId);
			emit('decisionVoteCast', {
				sessionId,
				itemId: winner.id,
				currentPair: nextPair
			});
		}

		return json({ ok: true, status: session.status });
	} catch (error) {
		if (error instanceof Error) {
			if (error.message === 'Decision session not found') {
				return json({ error: error.message }, { status: 404 });
			}

			if (conflictErrors.has(error.message)) {
				return json({ error: error.message }, { status: 409 });
			}
		}

		throw error;
	}
};
