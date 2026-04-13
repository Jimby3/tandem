import { writable } from 'svelte/store';
import type { Schedule } from '$lib/types.js';

type ScheduleSocketEvent = 'scheduleConfirmed' | 'scheduleCancelled' | 'scheduleAutoCompleted';

type SchedulePayload = Omit<Schedule, 'proposed_time' | 'created_at'> & {
	proposed_time: Date | string;
	created_at: Date | string;
};

const scheduleRefreshEvents = new Set<ScheduleSocketEvent>([
	'scheduleConfirmed',
	'scheduleCancelled',
	'scheduleAutoCompleted'
]);

function normalizeDate(value: Date | string) {
	if (value instanceof Date) {
		return value;
	}

	return new Date(value);
}

function normalizeSchedule(schedule: SchedulePayload | null): Schedule | null {
	if (!schedule) {
		return null;
	}

	return {
		...schedule,
		proposed_time: normalizeDate(schedule.proposed_time),
		created_at: normalizeDate(schedule.created_at)
	};
}

export function createScheduleStore(fetchImpl: typeof fetch = fetch) {
	const { subscribe, set } = writable<Schedule | null>(null);
	let latestFetchRequestId = 0;
	let latestAppliedSuccessRequestId = 0;

	async function fetchUpcoming() {
		const requestId = ++latestFetchRequestId;
		const response = await fetchImpl('/api/schedules/upcoming');
		if (!response.ok) {
			throw new Error(`Failed to fetch upcoming schedule with status ${response.status}`);
		}

		const payload = (await response.json()) as SchedulePayload | null;
		const schedule = normalizeSchedule(payload);
		if (requestId > latestAppliedSuccessRequestId) {
			latestAppliedSuccessRequestId = requestId;
			set(schedule);
		}
		return schedule;
	}

	function handleSocketEvent(event: string, _data: unknown) {
		if (!scheduleRefreshEvents.has(event as ScheduleSocketEvent)) {
			return;
		}

		void fetchUpcoming().catch(() => {});
	}

	return {
		subscribe,
		fetchUpcoming,
		handleSocketEvent
	};
}

export const scheduleStore = createScheduleStore();
