<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import type { DecisionItem } from '$lib/types.js';
	import ActivityCardRenderer from '$lib/components/modes/ActivityCardRenderer.svelte';
	import WatchCardRenderer from '$lib/components/modes/WatchCardRenderer.svelte';

	type VoteChoice = 'pass' | 'yes';
	type RendererComponent = typeof ActivityCardRenderer | typeof WatchCardRenderer;

	const dispatch = createEventDispatcher<{
		vote: { itemId: number; choice: VoteChoice };
	}>();

	export let item: DecisionItem;
	export let disabled = false;

	function resolveRenderer(mode: string): RendererComponent | null {
		if (mode === 'activities') {
			return ActivityCardRenderer;
		}

		if (mode === 'watch') {
			return WatchCardRenderer;
		}

		return null;
	}

	function formatModeLabel(mode: string) {
		if (mode === 'activities') {
			return 'Activities';
		}

		if (mode === 'watch') {
			return 'Watch';
		}

		return mode || 'Unknown mode';
	}

	function fallbackTitle(itemData: Record<string, unknown>) {
		const title = itemData.title;
		return typeof title === 'string' && title.trim().length > 0 ? title.trim() : 'Untitled item';
	}

	function handleVote(choice: VoteChoice) {
		if (disabled) {
			return;
		}

		dispatch('vote', { itemId: item.id, choice });
	}

	$: renderer = resolveRenderer(item.mode);
	$: modeLabel = formatModeLabel(item.mode);
</script>

<article class="card space-y-4" class:opacity-70={disabled}>
	<div class="flex items-center justify-between gap-3">
		<p class="text-xs uppercase tracking-[0.2em] text-warm-300">{modeLabel}</p>
		<p class="text-xs text-stone-500">Round {item.round}</p>
	</div>

	{#if renderer}
		<svelte:component this={renderer} {item} />
	{:else}
		<div class="space-y-1">
			<h3 class="text-xl font-semibold text-stone-100">{fallbackTitle(item.item_data)}</h3>
			<p class="text-sm text-stone-400">Preview unavailable for this mode.</p>
		</div>
	{/if}

	<div class="grid grid-cols-2 gap-2 pt-2">
		<button class="btn-ghost w-full" type="button" disabled={disabled} on:click={() => handleVote('pass')}>
			Pass
		</button>
		<button class="btn-primary w-full" type="button" disabled={disabled} on:click={() => handleVote('yes')}>
			Yes
		</button>
	</div>
</article>
