import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { deleteTag, renameTag } from '$lib/server/services/tags.js';

const renameTagSchema = z.object({
	name: z.string().min(1)
});

function parseTagId(value: string) {
	const id = Number(value);
	return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function unauthorized() {
	return json({ error: 'Unauthorized' }, { status: 401 });
}

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) {
		return unauthorized();
	}

	const paramId = params.id;
	if (!paramId) {
		return json({ error: 'Invalid tag id' }, { status: 400 });
	}

	const id = parseTagId(paramId);
	if (!id) {
		return json({ error: 'Invalid tag id' }, { status: 400 });
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const parsedBody = renameTagSchema.safeParse(body);
	if (!parsedBody.success) {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}

	const tag = await renameTag(id, parsedBody.data.name);
	if (!tag) {
		return json({ error: 'Tag not found' }, { status: 404 });
	}

	return json({ tag });
};

export const DELETE: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) {
		return unauthorized();
	}

	const paramId = params.id;
	if (!paramId) {
		return json({ error: 'Invalid tag id' }, { status: 400 });
	}

	const id = parseTagId(paramId);
	if (!id) {
		return json({ error: 'Invalid tag id' }, { status: 400 });
	}

	const removed = await deleteTag(id);
	if (!removed) {
		return json({ error: 'Tag not found' }, { status: 404 });
	}

	return json({ ok: true });
};
