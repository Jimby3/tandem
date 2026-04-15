<script lang="ts">
import { createEventDispatcher } from 'svelte';
import type { Schedule } from '$lib/types.js';
import {
	formatProposedDate,
	formatProposedTimeForInput,
	getPendingStatusLabel,
	getProposalDirectionLabel
} from './scheduleProposalCard.js';

type ScheduleWithActivityTitle = Schedule & { activity_title: string };

export let schedule: ScheduleWithActivityTitle;
export let isIncoming: boolean;
export let disabled = false;

const dispatch = createEventDispatcher<{
	accept: number;
	decline: number;
	cancel: number;
	edit: { scheduleId: number; activityId: number; proposedTime: string };
}>();

let editing = false;
let editTime = '';
$: if (!editing) {
	editTime = formatProposedTimeForInput(schedule.proposed_time);
}

$: directionLabel = getProposalDirectionLabel(isIncoming);
$: pendingStatusLabel = getPendingStatusLabel();
$: formattedProposedDate = formatProposedDate(schedule.proposed_time);
$: canSave = editTime.trim().length > 0 && !Number.isNaN(new Date(editTime).getTime());

function handleAccept() {
	dispatch('accept', schedule.id);
}

function handleDecline() {
	dispatch('decline', schedule.id);
}

function handleCancel() {
	dispatch('cancel', schedule.id);
}

function handleEdit() {
	editing = true;
}

function handleDiscard() {
	editing = false;
	editTime = formatProposedTimeForInput(schedule.proposed_time);
}

function handleSave() {
	if (!canSave) return;
	dispatch('edit', {
		scheduleId: schedule.id,
		activityId: schedule.activity_id,
		proposedTime: new Date(editTime).toISOString()
	});
}

let lastProposedTime = schedule.proposed_time.getTime();
$: {
	const t = schedule.proposed_time.getTime();
	if (t !== lastProposedTime) {
		lastProposedTime = t;
		editing = false;
	}
}
</script>

<div class="card space-y-4">
	<div class="flex items-start justify-between gap-3">
		<div class="space-y-1">
			<p class="text-sm uppercase tracking-[0.2em] text-warm-300">{directionLabel}</p>
			<h2 class="text-xl font-semibold text-stone-100">{schedule.activity_title}</h2>
			{#if !editing}
				<p class="text-sm text-stone-300">{formattedProposedDate}</p>
			{/if}
		</div>

		<span
			class="inline-flex rounded-full border border-warm-400/40 bg-warm-500/10 px-2.5 py-1 text-xs font-medium text-warm-200"
		>
			{pendingStatusLabel}
		</span>
	</div>

	{#if editing && !isIncoming}
		<div class="space-y-1">
			<label class="text-sm text-stone-300" for="edit-proposed-time-{schedule.id}">New date and time</label>
			<input
				id="edit-proposed-time-{schedule.id}"
				class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
				type="datetime-local"
				bind:value={editTime}
				{disabled}
			/>
		</div>
		<div class="flex flex-wrap items-center gap-3">
			<button class="btn-ghost" type="button" on:click={handleDiscard} {disabled}>Discard</button>
			<button class="btn-primary" type="button" on:click={handleSave} disabled={!canSave || disabled}>Save changes</button>
			<button
				class="text-sm text-stone-400 transition hover:text-stone-200"
				type="button"
				on:click={handleCancel}
				{disabled}
			>or cancel proposal</button>
		</div>
	{:else}
		<div class="flex flex-wrap gap-2">
			{#if isIncoming}
				<button class="btn-ghost" type="button" on:click={handleDecline} {disabled}>Decline</button>
				<button class="btn-primary" type="button" on:click={handleAccept} {disabled}>Accept</button>
			{:else}
				<button class="btn-ghost" type="button" on:click={handleCancel} {disabled}>Cancel</button>
				<button class="btn-ghost" type="button" on:click={handleEdit} {disabled}>Edit</button>
			{/if}
		</div>
	{/if}
</div>
