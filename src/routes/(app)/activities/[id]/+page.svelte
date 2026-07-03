<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import ActivityCard from '$lib/components/ActivityCard.svelte';
	import ActivityForm from '$lib/components/ActivityForm.svelte';
	import ScoreInput from '$lib/components/ScoreInput.svelte';
	import { formatTimeZoneLabel } from '$lib/timezone.js';
	import type { Activity, EffortLevel, LocationType } from '$lib/types.js';
	import { withFallbackMyScore } from './activity-score-state.js';
	import { buildScheduleProposalPayload } from './schedule-proposal.js';

	type ActivityFormSubmitPayload = {
		title: string;
		description: string | null;
		effort_level: EffortLevel;
		location_type: LocationType;
		is_repeatable: boolean;
		duration_minutes: number | null;
		photo_url: string | null;
		scheduled_for: string | null;
		tags: string[];
	};

	type PageData = {
		activity: Activity;
	};

	export let data: PageData;

	let activity: Activity = data.activity;
	let availableTags: string[] = [];
	let selectedScore = activity.my_score;
	let editing = false;
	let submittingScore = false;
	let savingActivity = false;
	let requestingDeletion = false;
	let submittingProposal = false;
	let errorMessage = '';
	let proposedTime = '';
	const scheduleTimezoneLabel = formatTimeZoneLabel(new Date());
	let proposalPayload = buildScheduleProposalPayload(activity.id, proposedTime);

	$: bothSubmitted = activity.my_score !== null && activity.partner_score !== null;
	$: if (activity.my_score !== null) {
		selectedScore = activity.my_score;
	}
	$: proposalPayload = buildScheduleProposalPayload(activity.id, proposedTime);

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

	async function refreshActivity(fallbackMyScore: number | null = null) {
		const response = await fetch(`/api/activities/${activity.id}`);
		if (!response.ok) {
			errorMessage = 'Failed to refresh activity.';
			return;
		}

		const payload = (await response.json()) as { activity?: Activity };
		if (!payload.activity) {
			errorMessage = 'Failed to refresh activity.';
			return;
		}

		activity = withFallbackMyScore(payload.activity, fallbackMyScore);
	}

	async function handleScore(event: CustomEvent<{ score: number }>) {
		submittingScore = true;
		errorMessage = '';

		try {
			// Session cookie auth is handled by SvelteKit hooks.
			const response = await fetch(`/api/activities/${activity.id}/score`, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ score: event.detail.score })
			});

			if (!response.ok) {
				errorMessage = 'Failed to submit score.';
				return;
			}

			const payload = (await response.json()) as { score?: { score?: unknown } };
			const submittedScore =
				typeof payload.score?.score === 'number' ? payload.score.score : event.detail.score;
			activity = withFallbackMyScore(activity, submittedScore);
			await refreshActivity(submittedScore);
		} finally {
			submittingScore = false;
		}
	}

	async function handleEdit(event: CustomEvent<ActivityFormSubmitPayload>) {
		savingActivity = true;
		errorMessage = '';

		try {
			// Session cookie auth is handled by SvelteKit hooks.
			const response = await fetch(`/api/activities/${activity.id}`, {
				method: 'PATCH',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify(event.detail)
			});

			if (!response.ok) {
				errorMessage = 'Failed to update activity.';
				return;
			}

			const payload = (await response.json()) as { activity?: Activity };
			if (!payload.activity) {
				errorMessage = 'Failed to update activity.';
				return;
			}

			activity = payload.activity;
			editing = false;
		} finally {
			savingActivity = false;
		}
	}

	async function requestDeletion() {
		requestingDeletion = true;
		errorMessage = '';

		try {
			// Session cookie auth is handled by SvelteKit hooks.
			const response = await fetch('/api/deletion-requests', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ activityId: activity.id })
			});

			if (!response.ok) {
				errorMessage = 'Failed to request deletion.';
				return;
			}

			await goto('/activities');
		} finally {
			requestingDeletion = false;
		}
	}

	async function proposeSchedule() {
		const payload = proposalPayload;
		if (!payload) {
			return;
		}

		submittingProposal = true;
		errorMessage = '';

		try {
			let response: Response;
			try {
				response = await fetch('/api/schedules', {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json'
					},
					body: JSON.stringify(payload)
				});
			} catch {
				errorMessage = 'Failed to propose schedule.';
				return;
			}

			if (!response.ok) {
				errorMessage = 'Failed to propose schedule.';
				return;
			}

			await goto('/requests');
		} finally {
			submittingProposal = false;
		}
	}
</script>

<svelte:head>
	<title>{activity.title} · Activity</title>
</svelte:head>

<section class="mx-auto max-w-3xl space-y-4 px-4 pb-24 pt-8">
	<div class="flex items-center justify-between">
		<a class="text-sm text-stone-400 transition hover:text-stone-200" href="/activities">← Activities</a>
		<div class="flex flex-wrap gap-2">
			<button class="btn-ghost text-sm" type="button" on:click={() => (editing = !editing)}>
				{editing ? 'Cancel edit' : 'Edit'}
			</button>
			<button class="text-sm text-red-300 transition hover:text-red-200" type="button" on:click={requestDeletion} disabled={requestingDeletion}>
				{requestingDeletion ? 'Requesting…' : 'Request deletion'}
			</button>
		</div>
	</div>

	{#if errorMessage}
		<div class="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
			{errorMessage}
		</div>
	{/if}

	{#if editing}
		<ActivityForm
			value={activity}
			{availableTags}
			busy={savingActivity}
			showCancel={true}
			submitLabel="Save activity"
			on:submit={handleEdit}
			on:cancel={() => (editing = false)}
		/>
	{:else}
		<ActivityCard {activity} />

		{#if activity.status === 'ready'}
			<section class="card space-y-4">
				<h2 class="text-lg font-semibold text-stone-100">Propose a schedule</h2>
				<div class="space-y-1">
					<label class="text-sm text-stone-300" for="activity-proposed-time">When should this happen?</label>
					<input
						id="activity-proposed-time"
						class="w-full max-w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
						type="datetime-local"
						bind:value={proposedTime}
						disabled={submittingProposal}
					/>
					<p class="text-xs text-stone-500">Times are shown in your local timezone: {scheduleTimezoneLabel}</p>
				</div>
				<button
					class="btn-primary"
					type="button"
					on:click={proposeSchedule}
					disabled={!proposalPayload || submittingProposal}
				>
					{submittingProposal ? 'Proposing…' : 'Propose schedule'}
				</button>
			</section>
		{/if}

		{#if activity.status === 'scoring' || activity.status === 'ready'}
			<ScoreInput
				value={selectedScore}
				myScore={activity.my_score}
				partnerScore={activity.partner_score}
				{bothSubmitted}
				disabled={submittingScore}
				on:change={(event) => (selectedScore = event.detail.score)}
				on:submit={handleScore}
			/>
		{/if}
	{/if}
</section>
