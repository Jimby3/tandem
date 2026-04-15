<script lang="ts">
	import { goto, invalidateAll } from '$app/navigation';
	import ActivityCard from '$lib/components/ActivityCard.svelte';
	import DeletionRequestCard from '$lib/components/DeletionRequestCard.svelte';
	import ScheduleProposalCard from '$lib/components/ScheduleProposalCard.svelte';
	import type { Activity, Schedule } from '$lib/types.js';

	type ScheduleWithActivityTitle = Schedule & { activity_title: string };
	type DeletionRequest = {
		id: number;
		activity_id: number;
		activity_title?: string;
		requested_by: number;
		status: 'pending' | 'approved' | 'rejected';
		created_at: Date | string;
	};

	type PageData = {
		scoringQueue: Activity[];
		pendingSchedules: ScheduleWithActivityTitle[];
		outgoingSchedules: ScheduleWithActivityTitle[];
		deletionRequests: DeletionRequest[];
		myDeletionRequests: DeletionRequest[];
	};

	export let data: PageData;

	type ScheduleAction = 'accept' | 'decline' | 'cancel';
	type DeletionAction = 'approved' | 'rejected';

	let actionError = '';
	let actionInProgress = false;

	$: totalIncoming =
		data.scoringQueue.length + data.pendingSchedules.length + data.deletionRequests.length;
	$: totalOutgoing = data.outgoingSchedules.length + data.myDeletionRequests.length;
	$: hasRequests = totalIncoming > 0 || totalOutgoing > 0;

	async function runAction(url: string, method: 'POST' | 'PUT' | 'PATCH', body: Record<string, unknown>) {
		if (actionInProgress) {
			return;
		}

		actionInProgress = true;
		actionError = '';

		try {
			let response: Response;
			try {
				response = await fetch(url, {
					method,
					headers: {
						'Content-Type': 'application/json'
					},
					body: JSON.stringify(body)
				});
			} catch {
				actionError = 'Failed to update request.';
				return;
			}

			if (!response.ok) {
				actionError = 'Failed to update request.';
				return;
			}

			await invalidateAll();
		} finally {
			actionInProgress = false;
		}
	}

	async function updateSchedule(scheduleId: number, action: ScheduleAction) {
		await runAction(`/api/schedules/${scheduleId}`, 'PUT', { action });
	}

	async function updateDeletionRequest(requestId: number, status: DeletionAction) {
		await runAction(`/api/deletion-requests/${requestId}`, 'PATCH', { status });
	}

	function handleAccept(event: CustomEvent<number>) {
		void updateSchedule(event.detail, 'accept');
	}

	function handleDecline(event: CustomEvent<number>) {
		void updateSchedule(event.detail, 'decline');
	}

	function handleCancel(event: CustomEvent<number>) {
		void updateSchedule(event.detail, 'cancel');
	}

	function handleEdit(event: CustomEvent<{ scheduleId: number; activityId: number; proposedTime: string }>) {
		void runAction('/api/schedules', 'POST', {
			activity_id: event.detail.activityId,
			proposed_time: event.detail.proposedTime
		});
	}

	function handleDeletionApprove(event: CustomEvent<number>) {
		void updateDeletionRequest(event.detail, 'approved');
	}

	function handleDeletionReject(event: CustomEvent<number>) {
		void updateDeletionRequest(event.detail, 'rejected');
	}
</script>

<svelte:head>
	<title>Requests</title>
</svelte:head>

<section class="mx-auto max-w-3xl space-y-4 px-4 pb-24 pt-8">
	<div class="space-y-1">
		<p class="text-sm uppercase tracking-[0.2em] text-warm-300">Requests</p>
		<h1 class="text-3xl font-semibold text-stone-100">Requests</h1>
	</div>

	{#if actionError}
		<div class="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
			{actionError}
		</div>
	{/if}

	{#if actionInProgress}
		<p class="text-sm text-stone-400">Updating request…</p>
	{/if}

	{#if !hasRequests}
		<div class="card space-y-2 p-8 text-center">
			<p class="text-4xl">📬</p>
			<p class="font-medium text-stone-200">No requests right now</p>
			<p class="text-sm text-stone-400">Incoming and sent schedule proposals will appear here.</p>
		</div>
	{:else}
		{#if data.scoringQueue.length > 0}
			<section class="space-y-3">
				<h2 class="text-lg font-semibold text-stone-100">Score needed</h2>
				{#each data.scoringQueue as activity (activity.id)}
					<ActivityCard {activity} onClick={() => goto(`/activities/${activity.id}`)} />
				{/each}
			</section>
		{/if}

		{#if data.pendingSchedules.length > 0}
			<section class="space-y-3">
				<h2 class="text-lg font-semibold text-stone-100">Incoming proposals</h2>
				{#each data.pendingSchedules as schedule (schedule.id)}
					<ScheduleProposalCard
						{schedule}
						isIncoming={true}
						disabled={actionInProgress}
						on:accept={handleAccept}
						on:decline={handleDecline}
					/>
				{/each}
			</section>
		{/if}

		{#if data.deletionRequests.length > 0}
			<section class="space-y-3">
				<h2 class="text-lg font-semibold text-stone-100">Deletion requests</h2>
				{#each data.deletionRequests as request (request.id)}
					<DeletionRequestCard
						{request}
						isIncoming={true}
						disabled={actionInProgress}
						on:approve={handleDeletionApprove}
						on:reject={handleDeletionReject}
					/>
				{/each}
			</section>
		{/if}

		{#if totalOutgoing > 0}
			<section class="space-y-3">
				<h2 class="text-lg font-semibold text-stone-100">Sent proposals</h2>
				{#each data.outgoingSchedules as schedule (schedule.id)}
					<ScheduleProposalCard
						{schedule}
						isIncoming={false}
						disabled={actionInProgress}
						on:cancel={handleCancel}
						on:edit={handleEdit}
					/>
				{/each}

				{#each data.myDeletionRequests as request (request.id)}
					<DeletionRequestCard {request} isIncoming={false} />
				{/each}
			</section>
		{/if}
	{/if}
</section>
