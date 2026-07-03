import type { PageLoad } from './$types';
import type { Activity } from '$lib/types.js';

type ActivitiesResponse = {
	activities?: Activity[];
};

export const load: PageLoad = async ({ fetch }) => {
	const response = await fetch('/api/activities?status=archived');
	if (!response.ok) {
		return { activities: [] };
	}

	const payload = (await response.json()) as ActivitiesResponse;
	return {
		activities: payload.activities ?? []
	};
};
