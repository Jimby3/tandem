<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import ActivityForm from '$lib/components/ActivityForm.svelte';
	import type { ActivityStatus, EffortLevel, LocationType } from '$lib/types.js';

	type ActivityFormSubmitPayload = {
		title: string;
		description: string | null;
		effort_level: EffortLevel;
		location_type: LocationType;
		status: ActivityStatus;
		duration_minutes: number | null;
		photo_url: string | null;
		scheduled_for: string | null;
		tags: string[];
	};

	let availableTags: string[] = [];
	let busy = false;
	let errorMessage = '';

	onMount(() => {
		void loadTags();
	});

	async function loadTags() {
		const response = await fetch('/api/tags');
		if (!response.ok) {
			return;
		}

		const payload = (await response.json()) as { tags?: Array<{ name: string }> };
		availableTags = payload.tags?.map((tag) => tag.name) ?? [];
	}

	async function handleSubmit(event: CustomEvent<ActivityFormSubmitPayload>) {
		busy = true;
		errorMessage = '';

		try {
			// Session cookie auth is handled by SvelteKit hooks.
			const response = await fetch('/api/activities', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify(event.detail)
			});

			if (!response.ok) {
				errorMessage = 'Failed to create activity.';
				return;
			}

			await goto('/activities');
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>New Activity</title>
</svelte:head>

<section class="mx-auto max-w-3xl space-y-4 px-4 pb-24 pt-8">
	<div class="flex items-center gap-3">
		<a class="text-sm text-stone-400 transition hover:text-stone-200" href="/activities">← Activities</a>
		<h1 class="text-2xl font-semibold text-stone-100">New Activity</h1>
	</div>

	{#if errorMessage}
		<div class="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
			{errorMessage}
		</div>
	{/if}

	<ActivityForm
		{availableTags}
		{busy}
		showCancel={true}
		submitLabel="Create activity"
		on:submit={handleSubmit}
		on:cancel={() => goto('/activities')}
	/>
</section>
