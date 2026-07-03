import type { Activity } from '$lib/types.js';

export function withFallbackMyScore(activity: Activity, fallbackMyScore: number | null): Activity {
	if (activity.my_score !== null || fallbackMyScore === null) {
		return activity;
	}

	return {
		...activity,
		my_score: fallbackMyScore
	};
}
