import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';
import type { Activity } from '$lib/types.js';

type ActivityResponse = {
	activity?: Activity;
};

export const load: PageLoad = async ({ params, fetch }) => {
	const response = await fetch(`/api/activities/${params.id}`);
	if (!response.ok) {
		throw error(404, 'Activity not found');
	}

	const payload = (await response.json()) as ActivityResponse;
	if (!payload.activity) {
		throw error(404, 'Activity not found');
	}

	return {
		activity: payload.activity
	};
};
