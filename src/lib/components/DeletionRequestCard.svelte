<script lang="ts">
	import { createEventDispatcher } from 'svelte';

	type DeletionRequestCardRequest = {
		id: number;
		activity_title?: string;
		status: string;
		created_at: string | Date;
	};

	export let request: DeletionRequestCardRequest;
	export let isIncoming: boolean;
	export let disabled = false;

	const dispatch = createEventDispatcher<{
		approve: number;
		reject: number;
	}>();

	$: activityTitle =
		typeof request.activity_title === 'string' && request.activity_title.trim().length > 0
			? request.activity_title
			: 'Untitled activity';
</script>

<div class="card space-y-4">
	<div class="flex items-start justify-between gap-3">
		<div class="space-y-1">
			<p class="text-sm uppercase tracking-[0.2em] text-red-300">
				{isIncoming ? 'Deletion request from partner' : 'Deletion request from you'}
			</p>
			<h2 class="text-xl font-semibold text-stone-100">{activityTitle}</h2>
		</div>

		<span
			class="inline-flex rounded-full border border-red-400/40 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-200"
		>
			delete?
		</span>
	</div>

	{#if isIncoming}
		<div class="flex flex-wrap gap-2">
			<button class="btn-ghost" type="button" on:click={() => dispatch('reject', request.id)} disabled={disabled}
				>Decline</button
			>
			<button
				class="btn-primary bg-red-700 hover:bg-red-600"
				type="button"
				on:click={() => dispatch('approve', request.id)}
				disabled={disabled}
				>Delete</button
			>
		</div>
	{:else}
		<p class="text-sm text-stone-400">Waiting for partner approval.</p>
	{/if}
</div>
