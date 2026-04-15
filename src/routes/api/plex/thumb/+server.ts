import { json, type RequestHandler } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.user) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const path = url.searchParams.get('path');
	if (!path || !path.startsWith('/') || path.includes('..') || path.includes('?')) {
		return json({ error: 'Missing or invalid path' }, { status: 400 });
	}

	const plexUrl = env.PLEX_URL?.trim().replace(/\/+$/, '') ?? '';
	const plexToken = env.PLEX_TOKEN?.trim() ?? '';
	const targetUrl = `${plexUrl}${path}?X-Plex-Token=${encodeURIComponent(plexToken)}`;

	try {
		const upstream = await fetch(targetUrl, { headers: { Accept: 'image/*' } });
		if (!upstream.ok) {
			return json({ error: `Plex returned ${upstream.status}` }, { status: 502 });
		}
		const contentType = upstream.headers.get('Content-Type') ?? 'application/octet-stream';
		return new Response(upstream.body, {
			status: 200,
			headers: { 'Content-Type': contentType }
		});
	} catch {
		return json({ error: 'Plex unavailable' }, { status: 502 });
	}
};
