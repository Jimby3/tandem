import { json, type RequestHandler } from '@sveltejs/kit';
import { getLibraryMeta } from '$lib/server/services/plex.js';

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const meta = await getLibraryMeta();
		return json(meta);
	} catch (error) {
		const message = error instanceof Error ? error.message : 'Plex unavailable';
		return json({ error: message }, { status: 503 });
	}
};
