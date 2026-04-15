import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Activity, ActivityFilters } from '$lib/types.js';

const { fetchMock } = vi.hoisted(() => {
const fetchMock = vi.fn();
return { fetchMock };
});

vi.mock('$app/environment', () => ({
browser: true
}));

vi.stubGlobal('fetch', fetchMock);

const { createActivitiesStore } = await import('./activities.js');

function buildActivity(id: number, overrides: Partial<Activity> = {}): Activity {
return {
id,
title: `Activity ${id}`,
description: null,
effort_level: 'low',
location_type: 'home',
status: 'ready',
created_by: 1,
duration_minutes: null,
photo_url: null,
scheduled_for: null,
completed_at: null,
archived_at: null,
created_at: new Date('2024-01-01T00:00:00.000Z'),
updated_at: new Date('2024-01-01T00:00:00.000Z'),
tags: [],
avg_score: null,
score_count: 0,
my_score: null,
partner_score: null,
...overrides
};
}

describe('activities store', () => {
beforeEach(() => {
fetchMock.mockReset();
});

	it('fetches activities without filters and updates state', async () => {
	const store = createActivitiesStore(fetchMock as unknown as typeof fetch, true);
const nextActivities = [buildActivity(1), buildActivity(2)];
fetchMock.mockResolvedValueOnce({
ok: true,
json: vi.fn().mockResolvedValueOnce({ activities: nextActivities })
});

let current: Activity[] = [];
const unsubscribe = store.subscribe((value) => {
current = value;
});

await expect(store.fetch()).resolves.toEqual(nextActivities);

expect(fetchMock).toHaveBeenCalledWith('/api/activities');
expect(current).toEqual(nextActivities);
unsubscribe();
});

	it('applies query filters to fetch requests', async () => {
	const store = createActivitiesStore(fetchMock as unknown as typeof fetch, true);
const filters: ActivityFilters = {
effort_level: 'high',
location_type: 'out',
status: 'scheduled',
tags: ['weekend']
};
fetchMock.mockResolvedValueOnce({
ok: true,
json: vi.fn().mockResolvedValueOnce({ activities: [] })
});

await store.fetch(filters);

const calledUrl = fetchMock.mock.calls[0]?.[0] as string;
const params = new URL(calledUrl, 'http://localhost').searchParams;
expect(params.get('effort_level')).toBe('high');
expect(params.get('location_type')).toBe('out');
expect(params.get('status')).toBe('scheduled');
expect(params.getAll('tag')).toEqual(['weekend']);
});

	it('appends multiple tag params for multi-tag filters', async () => {
		const store = createActivitiesStore(fetchMock as unknown as typeof fetch, true);
	fetchMock.mockResolvedValueOnce({
	ok: true,
	json: vi.fn().mockResolvedValueOnce({ activities: [] })
	});

	await store.fetch({ tags: ['food', 'outdoor'] });

	const calledUrl = fetchMock.mock.calls[0]?.[0] as string;
	const params = new URL(calledUrl, 'http://localhost').searchParams;
	expect(params.getAll('tag')).toEqual(['food', 'outdoor']);
	});

	it('keeps existing state when fetch fails', async () => {
	const store = createActivitiesStore(fetchMock as unknown as typeof fetch, true);
const existing = [buildActivity(5)];
store.handleSocketEvent('activityCreated', { activity: existing[0] });
fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });

let current: Activity[] = [];
const unsubscribe = store.subscribe((value) => {
current = value;
});

await expect(store.fetch()).rejects.toThrow('Failed to fetch activities with status 500');
expect(current).toEqual(existing);
unsubscribe();
});

	it('handles activityCreated socket events', () => {
	const store = createActivitiesStore(fetchMock as unknown as typeof fetch, true);
const created = buildActivity(10);

let current: Activity[] = [];
const unsubscribe = store.subscribe((value) => {
current = value;
});

store.handleSocketEvent('activityCreated', { activity: created });

expect(current).toEqual([created]);
unsubscribe();
});

	it('handles activityUpdated socket events', () => {
	const store = createActivitiesStore(fetchMock as unknown as typeof fetch, true);
const original = buildActivity(3, { title: 'Original' });
const updated = buildActivity(3, { title: 'Updated' });
store.handleSocketEvent('activityCreated', { activity: original });

let current: Activity[] = [];
const unsubscribe = store.subscribe((value) => {
current = value;
});

store.handleSocketEvent('activityUpdated', { activity: updated });

expect(current).toEqual([updated]);
unsubscribe();
});

	it('handles activityDeleted socket events', () => {
	const store = createActivitiesStore(fetchMock as unknown as typeof fetch, true);
store.handleSocketEvent('activityCreated', { activity: buildActivity(1) });
store.handleSocketEvent('activityCreated', { activity: buildActivity(2) });

let current: Activity[] = [];
const unsubscribe = store.subscribe((value) => {
current = value;
});

store.handleSocketEvent('activityDeleted', { id: 1 });

	expect(current.map((activity) => activity.id)).toEqual([2]);
	unsubscribe();
	});

	it('returns an empty list without network calls when not in browser', async () => {
		const store = createActivitiesStore(fetchMock as unknown as typeof fetch, false);
		const existing = [buildActivity(6)];
		store.handleSocketEvent('activityCreated', { activity: existing[0] });

		let current: Activity[] = [];
		const unsubscribe = store.subscribe((value) => {
			current = value;
		});

		await expect(store.fetch()).resolves.toEqual([]);
		expect(fetchMock).not.toHaveBeenCalled();
		expect(current).toEqual(existing);
		unsubscribe();
	});
});
