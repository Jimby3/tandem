import type { DecisionItem, DecisionModeServer } from '$lib/types';
import { fetchPlexLibrary } from '$lib/server/services/plex.js';

function getWinnerTitle(winner: DecisionItem) {
	const title = winner.item_data.title;
	return typeof title === 'string' && title.trim().length > 0 ? title : 'Unknown title';
}

export const watchMode: DecisionModeServer = {
	type: 'watch',
	label: 'Watch Together',
	fetchItems() {
		return fetchPlexLibrary();
	},
	async onWinner(winner) {
		console.info(`Watch winner: ${getWinnerTitle(winner)}`);
	}
};
