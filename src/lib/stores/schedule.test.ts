import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Schedule } from '$lib/types.js';

const { fetchMock } = vi.hoisted(() => ({
fetchMock: vi.fn()
}));

const { createScheduleStore } = await import('./schedule.js');

function buildSchedule(overrides: Partial<Schedule> = {}): Schedule {
return {
id: 9,
activity_id: 44,
activity_title: 'Movie Night',
proposed_by: 2,
proposed_time: new Date('2026-01-01T12:00:00.000Z'),
status: 'accepted',
proposer_calendar_event_id: null,
partner_calendar_event_id: null,
created_at: new Date('2026-01-01T10:00:00.000Z'),
...overrides
};
}

function deferred<T>() {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((resolvePromise) => {
		resolve = resolvePromise;
	});

	return { promise, resolve };
}

function requireSchedule(schedule: Schedule | null, message: string): Schedule {
	if (!schedule) {
		throw new Error(message);
	}

	return schedule;
}

describe('schedule store', () => {
beforeEach(() => {
fetchMock.mockReset();
});

it('fetchUpcoming stores upcoming schedule when response is ok', async () => {
const upcoming = buildSchedule();
fetchMock.mockResolvedValueOnce({
ok: true,
json: vi.fn().mockResolvedValueOnce(upcoming)
});
const store = createScheduleStore(fetchMock as unknown as typeof fetch);

let current: Schedule | null = null;
const unsubscribe = store.subscribe((value) => {
current = value;
});

await expect(store.fetchUpcoming()).resolves.toEqual(upcoming);
expect(fetchMock).toHaveBeenCalledWith('/api/schedules/upcoming');
expect(current).toEqual(upcoming);
unsubscribe();
});

it('fetchUpcoming throws and keeps state when response is not ok', async () => {
const upcoming = buildSchedule();
fetchMock
.mockResolvedValueOnce({
ok: true,
json: vi.fn().mockResolvedValueOnce(upcoming)
})
.mockResolvedValueOnce({ ok: false, status: 500 });
const store = createScheduleStore(fetchMock as unknown as typeof fetch);

let current: Schedule | null = null;
const unsubscribe = store.subscribe((value) => {
current = value;
});

await store.fetchUpcoming();
await expect(store.fetchUpcoming()).rejects.toThrow('Failed to fetch upcoming schedule with status 500');
expect(current).toEqual(upcoming);
unsubscribe();
});

it('fetchUpcoming keeps newest result when overlapping requests resolve out of order', async () => {
	const older = buildSchedule({ id: 1, activity_title: 'Older' });
	const newer = buildSchedule({ id: 2, activity_title: 'Newer' });
	const firstPayload = deferred<Schedule | null>();
	const secondPayload = deferred<Schedule | null>();

	fetchMock
		.mockResolvedValueOnce({
			ok: true,
			json: vi.fn().mockImplementation(() => firstPayload.promise)
		})
		.mockResolvedValueOnce({
			ok: true,
			json: vi.fn().mockImplementation(() => secondPayload.promise)
		});
	const store = createScheduleStore(fetchMock as unknown as typeof fetch);

	let current: Schedule | null = null;
	const unsubscribe = store.subscribe((value) => {
		current = value;
	});

	const firstFetch = store.fetchUpcoming();
	const secondFetch = store.fetchUpcoming();

	secondPayload.resolve(newer);
	await expect(secondFetch).resolves.toEqual(newer);
	expect(current).toEqual(newer);

	firstPayload.resolve(older);
	await expect(firstFetch).resolves.toEqual(older);
	expect(current).toEqual(newer);
	unsubscribe();
});

it('fetchUpcoming keeps older success when newer overlapping request fails first', async () => {
	const older = buildSchedule({ id: 1, activity_title: 'Older' });
	const firstPayload = deferred<Schedule | null>();
	fetchMock
		.mockResolvedValueOnce({
			ok: true,
			json: vi.fn().mockImplementation(() => firstPayload.promise)
		})
		.mockResolvedValueOnce({ ok: false, status: 500 });
	const store = createScheduleStore(fetchMock as unknown as typeof fetch);

	let current: Schedule | null = null;
	const unsubscribe = store.subscribe((value) => {
		current = value;
	});

	const firstFetch = store.fetchUpcoming();
	const secondFetch = store.fetchUpcoming();

	await expect(secondFetch).rejects.toThrow('Failed to fetch upcoming schedule with status 500');
	expect(current).toBeNull();

	firstPayload.resolve(older);
	await expect(firstFetch).resolves.toEqual(older);
	expect(current).toEqual(older);
	unsubscribe();
});

it('fetchUpcoming normalizes string date fields to Date objects', async () => {
	const rawSchedule = {
		...buildSchedule(),
		proposed_time: '2026-01-01T12:00:00.000Z',
		created_at: '2026-01-01T10:00:00.000Z'
	};
	fetchMock.mockResolvedValueOnce({
		ok: true,
		json: vi.fn().mockResolvedValueOnce(rawSchedule)
	});
	const store = createScheduleStore(fetchMock as unknown as typeof fetch);

	let current: Schedule | null = null;
	const unsubscribe = store.subscribe((value) => {
		current = value;
	});

	const fetched = await store.fetchUpcoming();
	expect(fetched).not.toBeNull();
	const fetchedSchedule = requireSchedule(fetched, 'Expected fetched schedule in state');
	const currentSchedule = requireSchedule(current, 'Expected fetched schedule in state');

	expect(fetchedSchedule.proposed_time).toBeInstanceOf(Date);
	expect(fetchedSchedule.created_at).toBeInstanceOf(Date);
	expect(fetchedSchedule.proposed_time.toISOString()).toBe(rawSchedule.proposed_time);
	expect(fetchedSchedule.created_at.toISOString()).toBe(rawSchedule.created_at);
	expect(currentSchedule.proposed_time).toBeInstanceOf(Date);
	expect(currentSchedule.created_at).toBeInstanceOf(Date);
	expect(currentSchedule.proposed_time.toISOString()).toBe(rawSchedule.proposed_time);
	expect(currentSchedule.created_at.toISOString()).toBe(rawSchedule.created_at);
	unsubscribe();
});

it('handleSocketEvent refetches for schedule socket events', () => {
fetchMock.mockResolvedValue({
ok: true,
json: vi.fn().mockResolvedValue(null)
});
const store = createScheduleStore(fetchMock as unknown as typeof fetch);

store.handleSocketEvent('scheduleConfirmed', { id: 1 });
store.handleSocketEvent('scheduleCancelled', { id: 1, reason: 'cancelled' });
store.handleSocketEvent('scheduleAutoCompleted', { count: 2 });

expect(fetchMock).toHaveBeenCalledTimes(3);
expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/schedules/upcoming');
expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/schedules/upcoming');
expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/schedules/upcoming');
});

it('handleSocketEvent ignores unrelated events', () => {
const store = createScheduleStore(fetchMock as unknown as typeof fetch);

store.handleSocketEvent('activityCreated', { id: 1 });
expect(fetchMock).not.toHaveBeenCalled();
});
});
