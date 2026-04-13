import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { advanceStatus, deleteActivity, getActivity, updateActivity } from '$lib/server/services/activities.js';
import { emit } from '$lib/server/socket.js';

const effortLevelSchema = z.enum(['low', 'medium', 'high']);
const locationTypeSchema = z.enum(['home', 'out']);
const activityStatusSchema = z.enum(['scoring', 'ready', 'scheduled', 'done', 'archived']);

const updateActivitySchema = z.object({
title: z.string().min(1).optional(),
description: z.string().nullable().optional(),
effort_level: effortLevelSchema.optional(),
location_type: locationTypeSchema.optional(),
status: activityStatusSchema.optional(),
duration_minutes: z.number().int().positive().nullable().optional(),
photo_url: z.string().url().nullable().optional(),
scheduled_for: z.string().datetime().nullable().optional(),
completed_at: z.string().datetime().nullable().optional(),
archived_at: z.string().datetime().nullable().optional(),
tags: z.array(z.string()).optional()
});

function parseActivityId(value: string) {
const id = Number(value);
return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function unauthorized() {
return json({ error: 'Unauthorized' }, { status: 401 });
}

export const GET: RequestHandler = async ({ locals, params }) => {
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

const activity = await getActivity(id);
if (!activity) {
return json({ error: 'Activity not found' }, { status: 404 });
}

return json({ activity });
};

export const PATCH: RequestHandler = async ({ locals, params, request }) => {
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

let body: unknown;
try {
body = await request.json();
} catch {
return json({ error: 'Invalid request body' }, { status: 400 });
}

const parsedBody = updateActivitySchema.safeParse(body);
if (!parsedBody.success) {
return json({ error: 'Invalid request body' }, { status: 400 });
}

const activity = await updateActivity(id, parsedBody.data);
if (!activity) {
return json({ error: 'Activity not found' }, { status: 404 });
}

emit('activityUpdated', { activity });
return json({ activity });
};

export const POST: RequestHandler = async ({ locals, params }) => {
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

const activity = await advanceStatus(id);
if (!activity) {
return json({ error: 'Activity not found' }, { status: 404 });
}

emit('activityUpdated', { activity });
return json({ activity });
};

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

const removed = await deleteActivity(id);
if (!removed) {
return json({ error: 'Activity not found' }, { status: 404 });
}

emit('activityDeleted', { id });
return json({ ok: true });
};
