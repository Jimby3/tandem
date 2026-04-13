import type { DecisionItem, DecisionModeServer } from '$lib/types';
import { fetchPlexLibrary, type WatchFilters } from '$lib/server/services/plex.js';

function getWinnerTitle(winner: DecisionItem) {
	const title = winner.item_data.title;
	return typeof title === 'string' && title.trim().length > 0 ? title : 'Unknown title';
}

export const watchMode: DecisionModeServer = {
	type: 'watch',
	label: 'Watch Together',
	fetchItems(filters?: Record<string, unknown>) {
		const watchFilters: WatchFilters = {};
		if (filters?.type === 'movie' || filters?.type === 'show') {
			watchFilters.type = filters.type;
		}
		if (Array.isArray(filters?.genres) && filters.genres.length > 0) {
			watchFilters.genres = filters.genres as string[];
		}
		if (typeof filters?.max_duration === 'number' && filters.max_duration > 0) {
			watchFilters.max_duration = filters.max_duration;
		}
		return fetchPlexLibrary(watchFilters);
	},
	async onWinner(winner) {
		console.info(`Watch winner: ${getWinnerTitle(winner)}`);
	}
};
