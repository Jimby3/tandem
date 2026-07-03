<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import type { Socket } from 'socket.io-client';
	import ActivityCard from '$lib/components/ActivityCard.svelte';
	import FilterBar from '$lib/components/FilterBar.svelte';
	import { activitiesStore } from '$lib/stores/activities.js';
	import { socket } from '$lib/stores/socket.js';
	import type { Activity, ActivityFilters } from '$lib/types.js';

	type PageData = {
		activities: Activity[];
		tags: Array<{ id: number; name: string }>;
	};

	export let data: PageData;

	let filters: ActivityFilters = {};
	let hasFetchedActivities = false;
	let unsubscribeSocketStore: (() => void) | null = null;
	let detachSocketHandlers: (() => void) | null = null;

	$: availableTags = data.tags.map((tag) => tag.name);
	$: displayedActivities = hasFetchedActivities ? $activitiesStore : data.activities;

	function attachSocketHandlers(io: Socket) {
		const handleActivityCreated = (payload: { activity?: Activity }) =>
			activitiesStore.handleSocketEvent('activityCreated', payload);
		const handleActivityUpdated = (payload: { activity?: Activity }) =>
			activitiesStore.handleSocketEvent('activityUpdated', payload);
		const handleActivityDeleted = (payload: { id?: number }) =>
			activitiesStore.handleSocketEvent('activityDeleted', payload);

		io.on('activityCreated', handleActivityCreated);
		io.on('activityUpdated', handleActivityUpdated);
		io.on('activityDeleted', handleActivityDeleted);

		return () => {
			io.off('activityCreated', handleActivityCreated);
			io.off('activityUpdated', handleActivityUpdated);
			io.off('activityDeleted', handleActivityDeleted);
		};
	}

	onMount(() => {
		void activitiesStore.fetch(filters).finally(() => {
			hasFetchedActivities = true;
		});

		unsubscribeSocketStore = socket.subscribe((io) => {
			detachSocketHandlers?.();
			detachSocketHandlers = null;
			if (io) {
				detachSocketHandlers = attachSocketHandlers(io);
			}
		});

		return () => {
			unsubscribeSocketStore?.();
			detachSocketHandlers?.();
		};
	});

	async function handleFilterChange(event: CustomEvent<ActivityFilters>) {
		filters = event.detail;
		await activitiesStore.fetch(filters);
		hasFetchedActivities = true;
	}
</script>

<svelte:head>
	<title>Activities</title>
</svelte:head>

<section class="mx-auto max-w-3xl space-y-4 px-4 pb-24 pt-8">
	<div class="flex items-center justify-between">
		<div>
			<h1 class="text-3xl font-semibold">Activities</h1>
		</div>
		<div class="flex items-center gap-2">
			<a class="btn-ghost text-sm" href="/activities/archive">Archive</a>
			<a class="btn-primary" href="/activities/new">+ Add</a>
		</div>
	</div>

	<FilterBar {filters} {availableTags} on:change={handleFilterChange} />

	<div class="space-y-3">
		{#each displayedActivities as activity (activity.id)}
			<ActivityCard {activity} onClick={() => goto(`/activities/${activity.id}`)} />
		{:else}
			<div class="card space-y-2 p-8 text-center">
				<p class="text-4xl">✨</p>
				<p class="font-medium text-stone-200">No activities yet</p>
				<p class="text-sm text-stone-400">Add something you&apos;d like to do together.</p>
			</div>
		{/each}
	</div>
</section>
