import type { DecisionItem, DecisionModeServer } from '$lib/types';
import { getActivities } from '$lib/server/services/activities.js';

type DecisionModeItem = Omit<DecisionItem, 'id' | 'session_id'>;

function resolveUserId(filters: Record<string, unknown>) {
	const rawUserId = filters.user_id;

	if (typeof rawUserId === 'number' && Number.isSafeInteger(rawUserId) && rawUserId > 0) {
		return rawUserId;
	}

	if (typeof rawUserId === 'string') {
		const normalizedUserId = rawUserId.trim();
		if (/^[1-9]\d*$/.test(normalizedUserId)) {
			const parsedUserId = Number(normalizedUserId);
			if (Number.isSafeInteger(parsedUserId)) {
				return parsedUserId;
			}
		}
	}

	return 1;
}

function getWinnerTitle(winner: DecisionItem) {
	const title = winner.item_data.title;
	return typeof title === 'string' && title.trim().length > 0 ? title : 'Unknown activity';
}

export const activitiesMode: DecisionModeServer = {
	type: 'activities',
	label: 'Pick an Activity',
	async fetchItems(filters) {
		const userId = resolveUserId(filters);
		const activities = await getActivities({ status: 'ready' });
		const userActivities = activities.filter((activity) => activity.created_by === userId);
		const items: DecisionModeItem[] = userActivities.map((activity) => ({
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
