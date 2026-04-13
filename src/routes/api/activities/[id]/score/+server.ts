import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { getScoresForActivity, submitScore } from '$lib/server/services/scores.js';
import { emit } from '$lib/server/socket.js';

const submitScoreSchema = z.object({
score: z.number().int().min(1).max(10)
});

function parseActivityId(value: string) {
const id = Number(value);
return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const paramId = params.id;
	if (!paramId) {
		return json({ error: 'Invalid activity id' }, { status: 400 });
	}

	const id = parseActivityId(paramId);
	if (!id) {
		return json({ error: 'Invalid activity id' }, { status: 400 });
	}

const scores = await getScoresForActivity(id);
return json({ scores });
};

export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const paramId = params.id;
	if (!paramId) {
		return json({ error: 'Invalid activity id' }, { status: 400 });
	}

	const id = parseActivityId(paramId);
	if (!id) {
		return json({ error: 'Invalid activity id' }, { status: 400 });
	}

let body: unknown;
try {
body = await request.json();
} catch {
return json({ error: 'Invalid request body' }, { status: 400 });
}

const parsedBody = submitScoreSchema.safeParse(body);
if (!parsedBody.success) {
return json({ error: 'Invalid request body' }, { status: 400 });
}

	try {
		const score = await submitScore(id, locals.user.id, parsedBody.data.score);
		emit('scoreCast', {
			activityId: id,
			userId: locals.user.id,
			score: parsedBody.data.score
		});

		return json({ score });
	} catch (error) {
		if (
			error &&
			typeof error === 'object' &&
			'code' in error &&
			error.code === '23503' &&
			'constraint' in error &&
			error.constraint === 'scores_activity_id_fkey'
		) {
			return json({ error: 'Activity not found' }, { status: 404 });
		}
		throw error;
	}
};
