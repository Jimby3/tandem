import { browser } from '$app/environment';
import { writable } from 'svelte/store';
import type { Activity, ActivityFilters } from '$lib/types.js';

type ActivitySocketEvent = 'activityCreated' | 'activityUpdated' | 'activityDeleted';

type ActivityWrapperPayload = {
activity?: Activity;
};

type ActivityDeletePayload = {
id?: number;
};

function buildActivitiesUrl(filters?: ActivityFilters) {
if (!filters) {
return '/api/activities';
}

const query = new URLSearchParams();
const { tags, ...rest } = filters;

for (const [key, value] of Object.entries(rest)) {
if (value !== undefined) {
query.set(key, value as string);
}
}

if (tags && tags.length > 0) {
for (const tag of tags) {
query.append('tag', tag);
}
}

const search = query.toString();
return search ? `/api/activities?${search}` : '/api/activities';
}

export function createActivitiesStore(fetchImpl: typeof fetch = fetch, isBrowser: boolean = browser) {
const { subscribe, set, update } = writable<Activity[]>([]);

return {
subscribe,
async fetch(filters?: ActivityFilters) {
if (!isBrowser) {
return [];
}

const response = await fetchImpl(buildActivitiesUrl(filters));
if (!response.ok) {
throw new Error(`Failed to fetch activities with status ${response.status}`);
}

const data = (await response.json()) as { activities: Activity[] };
set(data.activities);
return data.activities;
},
handleSocketEvent(event: ActivitySocketEvent, payload: ActivityWrapperPayload | ActivityDeletePayload) {
if (event === 'activityCreated') {
const activity = (payload as ActivityWrapperPayload).activity;
if (!activity) {
return;
}

update((activities) => {
const withoutExisting = activities.filter((item) => item.id !== activity.id);
return [activity, ...withoutExisting];
});
return;
}

if (event === 'activityUpdated') {
const activity = (payload as ActivityWrapperPayload).activity;
if (!activity) {
return;
}

update((activities) => {
const index = activities.findIndex((item) => item.id === activity.id);
if (index === -1) {
return [activity, ...activities];
}

const next = [...activities];
next[index] = activity;
return next;
});
return;
}

const id = (payload as ActivityDeletePayload).id;
if (id === undefined) {
return;
}

update((activities) => activities.filter((activity) => activity.id !== id));
}
};
}

export const activitiesStore = createActivitiesStore();
