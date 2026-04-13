import { env } from '$env/dynamic/private';
import type { DecisionItem } from '$lib/types';

type DecisionModeItem = Omit<DecisionItem, 'id' | 'session_id'>;

const XML_ENTITY_MAP: Record<string, string> = {
	'&amp;': '&',
	'&quot;': '"',
	'&apos;': "'",
	'&#39;': "'",
	'&lt;': '<',
	'&gt;': '>'
};

function decodeXmlEntities(value: string) {
	return value.replace(/&(amp|quot|apos|#39|lt|gt);/g, (entity) => XML_ENTITY_MAP[entity] ?? entity);
}

function escapeRegExp(value: string) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getAttribute(attributes: string, key: string) {
	const escapedKey = escapeRegExp(key);
	const match = new RegExp(`(?:^|\\s)${escapedKey}="([^"]*)"`, 'i').exec(attributes);
	return match ? decodeXmlEntities(match[1]) : '';
}

function toPositiveInt(value: string) {
	const parsed = Number.parseInt(value, 10);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function buildThumbUrl(plexUrl: string, thumbPath: string, plexToken: string) {
	if (!thumbPath) {
		return '';
	}

	const normalizedBaseUrl = plexUrl.replace(/\/+$/, '');
	const normalizedThumbPath = thumbPath.startsWith('/') ? thumbPath : `/${thumbPath}`;
	const tokenQuery = plexToken ? `?X-Plex-Token=${encodeURIComponent(plexToken)}` : '';
	return `${normalizedBaseUrl}${normalizedThumbPath}${tokenQuery}`;
}

export function parsePlexItems(xml: string, plexUrl: string, plexToken = ''): DecisionModeItem[] {
	const items: DecisionModeItem[] = [];
	const videoRegex = /<Video\b([^>]*?)(?:\/>|>)/gi;
	let match: RegExpExecArray | null;

	while ((match = videoRegex.exec(xml)) !== null) {
		const attributes = match[1];
		const thumbPath = getAttribute(attributes, 'thumb');

		items.push({
			mode: 'watch',
			item_id: null,
			item_data: {
				plex_key: getAttribute(attributes, 'ratingKey'),
				title: getAttribute(attributes, 'title'),
				year: getAttribute(attributes, 'year'),
				thumb_url: buildThumbUrl(plexUrl, thumbPath, plexToken),
				content_rating: getAttribute(attributes, 'contentRating'),
				summary: getAttribute(attributes, 'summary'),
				duration_ms: toPositiveInt(getAttribute(attributes, 'duration'))
			},
			round: 1,
			votes: 0,
			eliminated: false
		});
	}

	return items;
}

async function fetchPlexSectionKeys(baseUrl: string, plexToken: string): Promise<string[]> {
	const response = await fetch(
		`${baseUrl}/library/sections?X-Plex-Token=${encodeURIComponent(plexToken)}`,
		{ headers: { Accept: 'application/xml' } }
	);

	if (!response.ok) {
		throw new Error(`Plex sections returned status ${response.status}`);
	}

	const xml = await response.text();
	const keys: string[] = [];
	const sectionRegex = /<Directory\b[^>]*\bkey="([^"]+)"[^>]*>/gi;
	let match: RegExpExecArray | null;
	while ((match = sectionRegex.exec(xml)) !== null) {
		keys.push(match[1]);
	}
	return keys;
}

export async function fetchPlexLibrary(): Promise<DecisionModeItem[]> {
	const plexUrl = env.PLEX_URL?.trim();
	const plexToken = env.PLEX_TOKEN?.trim();

	if (!plexUrl || !plexToken) {
		console.warn('PLEX_URL or PLEX_TOKEN not set — watch mode returning empty list');
		return [];
	}

	const baseUrl = plexUrl.replace(/\/+$/, '');

	try {
		const sectionKeys = await fetchPlexSectionKeys(baseUrl, plexToken);

		const results = await Promise.all(
			sectionKeys.map(async (key) => {
				const response = await fetch(
					`${baseUrl}/library/sections/${encodeURIComponent(key)}/all?X-Plex-Token=${encodeURIComponent(plexToken)}`,
					{ headers: { Accept: 'application/xml' } }
				);

				if (!response.ok) {
					console.warn(`Plex section ${key} returned status ${response.status}`);
					return [];
				}

				const xml = await response.text();
				return parsePlexItems(xml, baseUrl, plexToken);
			})
		);

		return results.flat();
	} catch (error) {
		console.error('Plex fetch failed:', error);
		return [];
	}
}
