import type { PageLoad } from './$types';
import type { Activity } from '$lib/types.js';

type Tag = {
	id: number;
	name: string;
};

type ActivitiesResponse = {
	activities?: Activity[];
};

type TagsResponse = {
	tags?: Tag[];
};

export const load: PageLoad = async ({ fetch }) => {
	const [activitiesResponse, tagsResponse] = await Promise.all([fetch('/api/activities'), fetch('/api/tags')]);

	const activities = activitiesResponse.ok
		? (((await activitiesResponse.json()) as ActivitiesResponse).activities ?? [])
		: [];

	const tags = tagsResponse.ok ? (((await tagsResponse.json()) as TagsResponse).tags ?? []) : [];

	return {
		activities,
		tags
	};
};
