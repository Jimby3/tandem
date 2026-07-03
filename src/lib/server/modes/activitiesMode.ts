import type { DecisionItem, DecisionModeServer } from '$lib/types';
import { getActivities } from '$lib/server/services/activities.js';

type DecisionModeItem = Omit<DecisionItem, 'id' | 'session_id'>;

function getWinnerTitle(winner: DecisionItem) {
	const title = winner.item_data.title;
	return typeof title === 'string' && title.trim().length > 0 ? title : 'Unknown activity';
}

export const activitiesMode: DecisionModeServer = {
	type: 'activities',
	label: 'Pick an Activity',
	async fetchItems() {
		const activities = await getActivities({ status: 'ready' });
		const items: DecisionModeItem[] = activities.map((activity) => ({
			mode: 'activities',
			item_id: activity.id,
			item_data: {
				id: activity.id,
				title: activity.title,
				description: activity.description,
				effort_level: activity.effort_level,
				location_type: activity.location_type,
				duration_minutes: activity.duration_minutes,
				photo_url: activity.photo_url,
				avg_score: activity.avg_score,
				tags: activity.tags
			},
			round: 1,
			votes: 0,
			eliminated: false
		}));

		return items;
	},
	async onWinner(winner) {
		console.info(`Activities winner: ${getWinnerTitle(winner)}`);
	}
};
