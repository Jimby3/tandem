import { json, type RequestHandler } from '@sveltejs/kit';
import { z } from 'zod';
import { getAllTags, upsertTags } from '$lib/server/services/tags.js';

const upsertTagsSchema = z.object({
names: z.array(z.string().min(1)).min(1)
});

export const GET: RequestHandler = async ({ locals }) => {
if (!locals.user) {
return json({ error: 'Unauthorized' }, { status: 401 });
}

const tags = await getAllTags();
return json({ tags });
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

const parsedBody = upsertTagsSchema.safeParse(body);
if (!parsedBody.success) {
return json({ error: 'Invalid request body' }, { status: 400 });
}

const tagIds = await upsertTags(parsedBody.data.names);
return json({ tagIds });
};
