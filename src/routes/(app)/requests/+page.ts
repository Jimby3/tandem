import type { PageLoad } from './$types';
import type { Activity, Schedule } from '$lib/types.js';

type ScheduleWithActivityTitle = Schedule & { activity_title: string };
type ActivityPayload = Omit<Activity, 'scheduled_for' | 'completed_at' | 'archived_at' | 'created_at' | 'updated_at'> & {
	scheduled_for: Date | string | null;
	completed_at: Date | string | null;
	archived_at: Date | string | null;
	created_at: Date | string;
	updated_at: Date | string;
};
type DeletionRequest = {
	id: number;
	activity_id: number;
	activity_title?: string;
	requested_by: number;
	status: 'pending' | 'approved' | 'rejected';
	created_at: Date | string;
};

type SchedulePayload = Omit<Schedule, 'proposed_time' | 'created_at'> & {
	proposed_time: Date | string;
	created_at: Date | string;
	activity_title?: string | null;
};

function normalizeDate(value: Date | string) {
	if (value instanceof Date) {
		return value;
	}

	return new Date(value);
}

function normalizeNullableDate(value: Date | string | null) {
	return value === null ? null : normalizeDate(value);
}

function toScheduleWithActivityTitle(schedule: SchedulePayload): ScheduleWithActivityTitle {
	const activityTitle =
		typeof schedule.activity_title === 'string' && schedule.activity_title.trim().length > 0
			? schedule.activity_title
			: 'Scheduled activity';

	return {
		...schedule,
		proposed_time: normalizeDate(schedule.proposed_time),
		created_at: normalizeDate(schedule.created_at),
		activity_title: activityTitle
	};
}

function toActivity(activity: ActivityPayload): Activity {
	return {
		...activity,
		scheduled_for: normalizeNullableDate(activity.scheduled_for),
		completed_at: normalizeNullableDate(activity.completed_at),
		archived_at: normalizeNullableDate(activity.archived_at),
		created_at: normalizeDate(activity.created_at),
		updated_at: normalizeDate(activity.updated_at)
	};
}

async function fetchSchedules(
	fetchImpl: typeof fetch,
	endpoint: '/api/schedules/pending' | '/api/schedules/outgoing'
) {
	try {
		const response = await fetchImpl(endpoint);
		if (!response.ok) {
			return [];
		}

		const payload = (await response.json()) as unknown;
		if (!Array.isArray(payload)) {
			return [];
		}

		return payload.map((schedule) => toScheduleWithActivityTitle(schedule as SchedulePayload));
	} catch {
		return [];
	}
}

async function fetchArray<T>(fetchImpl: typeof fetch, endpoint: string): Promise<T[]> {
	try {
		const response = await fetchImpl(endpoint);
		if (!response.ok) {
			return [];
		}

		const payload = (await response.json()) as unknown;
		return Array.isArray(payload) ? (payload as T[]) : [];
	} catch {
		return [];
	}
}

export const load: PageLoad = async ({ fetch }) => {
	const [scoringQueue, pendingSchedules, outgoingSchedules, deletionRequests, myDeletionRequests] =
		await Promise.all([
			fetchArray<ActivityPayload>(fetch, '/api/activities/scoring').then((activities) => activities.map(toActivity)),
			fetchSchedules(fetch, '/api/schedules/pending'),
			fetchSchedules(fetch, '/api/schedules/outgoing'),
			fetchArray<DeletionRequest>(fetch, '/api/deletion-requests/pending'),
			fetchArray<DeletionRequest>(fetch, '/api/deletion-requests/mine')
		]);

	return {
		scoringQueue,
		pendingSchedules,
		outgoingSchedules,
		deletionRequests,
		myDeletionRequests
	};
};
