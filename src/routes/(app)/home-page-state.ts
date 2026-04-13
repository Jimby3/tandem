import type { Schedule } from '$lib/types.js';

export const HOME_COUNTDOWN_FALLBACK_TITLE = 'Scheduled activity';

export type UpcomingSchedule = Schedule & { activity_title: string };
export type UpcomingSchedulePayload = Omit<Schedule, 'proposed_time' | 'created_at'> & {
	proposed_time: Date | string;
	created_at: Date | string;
};

function normalizeDate(value: Date | string): Date {
	if (value instanceof Date) {
		return value;
	}

	return new Date(value);
}

export function normalizeUpcoming(upcoming: UpcomingSchedulePayload | null): Schedule | null {
	if (!upcoming) {
		return null;
	}

	return {
		...upcoming,
		proposed_time: normalizeDate(upcoming.proposed_time),
		created_at: normalizeDate(upcoming.created_at)
	};
}

export function toCountdownSchedule(upcoming: Schedule | null): UpcomingSchedule | null {
	if (!upcoming) {
		return null;
	}

	const activityTitle =
		typeof upcoming.activity_title === 'string' ? upcoming.activity_title.trim() : '';

	return {
		...upcoming,
		activity_title:
			activityTitle.length > 0 ? activityTitle : HOME_COUNTDOWN_FALLBACK_TITLE
	};
}

export function resolveDisplayedUpcoming(
	initialUpcoming: Schedule | null,
	clientUpcoming: Schedule | null,
	hasSuccessfulClientRefresh: boolean
): Schedule | null {
	if (hasSuccessfulClientRefresh) {
		return clientUpcoming;
	}

	return initialUpcoming;
}
