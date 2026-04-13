import { env } from '$env/dynamic/private';
import type { DecisionItem } from '$lib/types';

type DecisionModeItem = Omit<DecisionItem, 'id' | 'session_id'>;

export type PlexLibraryMeta = {
	types: Array<'movie' | 'show'>;
	genres: string[];
};

export type WatchFilters = {
	type?: 'movie' | 'show';
	genres?: string[];
	max_duration?: number;
};

type PlexSection = {
	key: string;
	type: string;
	title: string;
};

type PlexMetadata = {
	ratingKey: string;
	title: string;
	type: string;
	year?: number;
	thumb?: string;
	summary?: string;
	duration?: number;
	contentRating?: string;
	Genre?: Array<{ tag: string }>;
};

function plexCredentials() {
	return {
		url: env.PLEX_URL?.trim() ?? '',
		token: env.PLEX_TOKEN?.trim() ?? ''
	};
}

function isConfigured() {
	const { url, token } = plexCredentials();
	return Boolean(url && token);
}

async function plexFetch(path: string) {
	const { url, token } = plexCredentials();
	const response = await fetch(`${url.replace(/\/+$/, '')}${path}?X-Plex-Token=${encodeURIComponent(token)}`, {
		headers: { Accept: 'application/json' }
	});
	if (!response.ok) {
		throw new Error(`Plex returned ${response.status} for ${path}`);
	}
	return response.json() as Promise<{ MediaContainer: Record<string, unknown> }>;
}

function buildThumbUrl(thumbPath: string | undefined) {
	if (!thumbPath) return '';
	const { url, token } = plexCredentials();
	const base = url.replace(/\/+$/, '');
	const path = thumbPath.startsWith('/') ? thumbPath : `/${thumbPath}`;
	return `${base}${path}?X-Plex-Token=${encodeURIComponent(token)}`;
}

function toDecisionItem(item: PlexMetadata): DecisionModeItem {
	return {
		mode: 'watch',
		item_id: null,
		item_data: {
			plex_key: item.ratingKey,
			title: item.title,
			type: item.type,
			year: item.year ? String(item.year) : '',
			thumb_url: buildThumbUrl(item.thumb),
			content_rating: item.contentRating ?? '',
			summary: item.summary ?? '',
			genres: (item.Genre ?? []).map((g) => g.tag),
			duration_minutes: item.duration ? Math.round(item.duration / 60000) : null
		},
		round: 1,
		votes: 0,
		eliminated: false
	};
}

async function fetchSections(): Promise<PlexSection[]> {
	const data = await plexFetch('/library/sections');
	const dirs = data.MediaContainer.Directory as PlexSection[] | undefined;
	return (dirs ?? []).filter((s) => s.type === 'movie' || s.type === 'show');
}

export async function getLibraryMeta(): Promise<PlexLibraryMeta> {
	if (!isConfigured()) {
		throw new Error('Plex is not configured — set PLEX_URL and PLEX_TOKEN');
	}

	const sections = await fetchSections();
	const types = [...new Set(sections.map((s) => s.type as 'movie' | 'show'))];

	const genreSet = new Set<string>();
	await Promise.all(
		sections.map(async (section) => {
			try {
				const data = await plexFetch(`/library/sections/${section.key}/genre`);
				const dirs = data.MediaContainer.Directory as Array<{ title: string }> | undefined;
				(dirs ?? []).forEach((g) => genreSet.add(g.title));
			} catch {
				// skip sections that fail
			}
		})
	);

	return { types, genres: [...genreSet].sort() };
}

export async function fetchPlexLibrary(filters: WatchFilters = {}): Promise<DecisionModeItem[]> {
	if (!isConfigured()) {
		console.warn('PLEX_URL or PLEX_TOKEN not set — watch mode returning empty list');
		return [];
	}

	try {
		const sections = await fetchSections();
		const targetSections = filters.type
			? sections.filter((s) => s.type === filters.type)
			: sections;

		const allItems: PlexMetadata[] = [];

		await Promise.all(
			targetSections.map(async (section) => {
				try {
					const data = await plexFetch(`/library/sections/${section.key}/all`);
					const metadata = data.MediaContainer.Metadata as PlexMetadata[] | undefined;
					allItems.push(...(metadata ?? []));
				} catch (err) {
					console.warn(`Plex section ${section.key} failed:`, err);
				}
			})
		);

		let filtered = allItems;

		if (filters.genres && filters.genres.length > 0) {
			const wantedGenres = filters.genres.map((g) => g.toLowerCase());
			filtered = filtered.filter((item) =>
				(item.Genre ?? []).some((g) => wantedGenres.includes(g.tag.toLowerCase()))
			);
		}

		if (filters.max_duration) {
			const maxMs = filters.max_duration * 60000;
			filtered = filtered.filter((item) => !item.duration || item.duration <= maxMs);
		}

		// Shuffle and cap at 30
		const shuffled = filtered.sort(() => Math.random() - 0.5).slice(0, 30);
		return shuffled.map(toDecisionItem);
	} catch (error) {
		console.error('Plex fetch failed:', error);
		return [];
	}
}
