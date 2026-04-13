<script lang="ts">
import { createEventDispatcher } from 'svelte';
import type { Schedule } from '$lib/types.js';
import {
formatProposedDate,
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
}>();

$: directionLabel = getProposalDirectionLabel(isIncoming);
$: pendingStatusLabel = getPendingStatusLabel();
$: formattedProposedDate = formatProposedDate(schedule.proposed_time);

function handleAccept() {
dispatch('accept', schedule.id);
}

function handleDecline() {
dispatch('decline', schedule.id);
}

function handleCancel() {
dispatch('cancel', schedule.id);
}
</script>

<div class="card space-y-4">
<div class="flex items-start justify-between gap-3">
<div class="space-y-1">
<p class="text-sm uppercase tracking-[0.2em] text-warm-300">{directionLabel}</p>
<h2 class="text-xl font-semibold text-stone-100">{schedule.activity_title}</h2>
<p class="text-sm text-stone-300">{formattedProposedDate}</p>
</div>

<span
class="inline-flex rounded-full border border-warm-400/40 bg-warm-500/10 px-2.5 py-1 text-xs font-medium text-warm-200"
>
{pendingStatusLabel}
</span>
</div>

<div class="flex flex-wrap gap-2">
{#if isIncoming}
<button class="btn-ghost" type="button" on:click={handleDecline} disabled={disabled}>Decline</button>
<button class="btn-primary" type="button" on:click={handleAccept} disabled={disabled}>Accept</button>
{:else}
<button class="btn-ghost" type="button" on:click={handleCancel} disabled={disabled}>Cancel</button>
{/if}
</div>
</div>
