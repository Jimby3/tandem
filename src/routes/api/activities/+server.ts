import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { createActivity, getActivities } from '$lib/server/services/activities.js';
import { emit } from '$lib/server/socket.js';

const effortLevelSchema = z.enum(['low', 'medium', 'high']);
const locationTypeSchema = z.enum(['home', 'out']);
const activityStatusSchema = z.enum(['scoring', 'ready', 'scheduled', 'done', 'archived']);

const createActivitySchema = z.object({
title: z.string().min(1),
description: z.string().nullable().optional(),
effort_level: effortLevelSchema,
location_type: locationTypeSchema,
status: activityStatusSchema.optional(),
duration_minutes: z.number().int().positive().nullable().optional(),
photo_url: z.string().url().nullable().optional(),
scheduled_for: z.string().datetime().nullable().optional(),
tags: z.array(z.string()).optional()
});

const activityFiltersSchema = z.object({
effort_level: effortLevelSchema.optional(),
location_type: locationTypeSchema.optional(),
status: activityStatusSchema.optional(),
tag: z.string().min(1).optional()
});

function getFirstDefined(values: Array<string | null>) {
return values.find((value): value is string => value !== null);
}

export const GET: RequestHandler = async ({ locals, url }) => {
if (!locals.user) {
return json({ error: 'Unauthorized' }, { status: 401 });
}

const parsedFilters = activityFiltersSchema.safeParse({
effort_level: getFirstDefined([
url.searchParams.get('effort_level'),
url.searchParams.get('effortLevel'),
url.searchParams.get('effort')
]),
location_type: getFirstDefined([
url.searchParams.get('location_type'),
url.searchParams.get('locationType'),
url.searchParams.get('location')
]),
status: getFirstDefined([url.searchParams.get('status'), url.searchParams.get('activity_status')]),
tag: getFirstDefined([url.searchParams.get('tag'), url.searchParams.get('tags')])
});

if (!parsedFilters.success) {
return json({ error: 'Invalid query parameters' }, { status: 400 });
}

const activities = await getActivities(parsedFilters.data);
return json({ activities });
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

const parsedBody = createActivitySchema.safeParse(body);
if (!parsedBody.success) {
return json({ error: 'Invalid request body' }, { status: 400 });
}

const activity = await createActivity({
...parsedBody.data,
created_by: locals.user.id
});

emit('activityCreated', { activity });
return json({ activity }, { status: 201 });
};
