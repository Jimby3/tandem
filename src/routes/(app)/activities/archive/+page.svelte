<script lang="ts">
	import { goto } from '$app/navigation';
	import ActivityCard from '$lib/components/ActivityCard.svelte';
	import type { Activity } from '$lib/types.js';

	type PageData = {
		activities: Activity[];
	};

	export let data: PageData;

	let activities: Activity[] = data.activities;
	let busyActivityId: number | null = null;
	let errorMessage = '';

	async function unarchiveActivity(activityId: number) {
		busyActivityId = activityId;
		errorMessage = '';

		try {
			const response = await fetch(`/api/activities/${activityId}/archive`, {
				method: 'DELETE',
				headers: {
					'Content-Type': 'application/json'
				}
			});
			if (!response.ok) {
				errorMessage = 'Failed to unarchive activity.';
				return;
			}

			activities = activities.filter((activity) => activity.id !== activityId);
		} finally {
			busyActivityId = null;
		}
	}
</script>

<svelte:head>
	<title>Archived Activities</title>
</svelte:head>

<section class="mx-auto max-w-3xl space-y-4 px-4 pb-24 pt-8">
	<div class="flex items-center justify-between">
		<div class="flex items-center gap-3">
			<a class="text-sm text-stone-400 transition hover:text-stone-200" href="/activities">← Activities</a>
			<h1 class="text-2xl font-semibold text-stone-100">Archived Activities</h1>
		</div>
	</div>

	{#if errorMessage}
		<div class="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
			{errorMessage}
		</div>
	{/if}

	<div class="space-y-3">
		{#each activities as activity (activity.id)}
			<div class="space-y-2">
				<ActivityCard {activity} onClick={() => goto(`/activities/${activity.id}`)} />
				<div class="flex justify-end">
					<button
						type="button"
						class="btn-ghost text-sm"
						on:click={() => unarchiveActivity(activity.id)}
						disabled={busyActivityId === activity.id}
					>
						{busyActivityId === activity.id ? 'Unarchiving…' : 'Unarchive'}
					</button>
				</div>
			</div>
		{:else}
			<div class="card space-y-2 p-8 text-center">
				<p class="text-4xl">🗂️</p>
				<p class="font-medium text-stone-200">No archived activities</p>
				<p class="text-sm text-stone-400">Archived activities will appear here.</p>
			</div>
		{/each}
	</div>
</section>
