import type { PageLoad } from './$types';
import type { Schedule } from '$lib/types.js';

export const load: PageLoad = async ({ fetch }) => {
	try {
		const response = await fetch('/api/schedules/upcoming');
		const upcoming = response.ok ? ((await response.json()) as Schedule | null) : null;

		return { upcoming };
	} catch {
		return { upcoming: null };
	}
};
