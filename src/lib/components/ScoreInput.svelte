<script lang="ts">
	import { createEventDispatcher } from 'svelte';

	const dispatch = createEventDispatcher<{
		change: { score: number };
		submit: { score: number };
	}>();

	export let value: number | null = null;
	export let disabled = false;
	export let showSubmit = true;
	export let bothSubmitted = false;
	export let myScore: number | null = null;
	export let partnerScore: number | null = null;

	const scores = Array.from({ length: 10 }, (_, index) => index + 1);

	function buttonClass(score: number) {
		if (disabled) {
			return 'cursor-not-allowed border-stone-800 bg-stone-950 text-stone-500';
		}

		return value === score
			? 'border-warm-300 bg-warm-500 text-stone-950'
			: 'border-stone-700 bg-stone-900 text-stone-200 hover:border-warm-400 hover:text-warm-200';
	}

	function selectScore(score: number) {
		if (disabled) {
			return;
		}

		value = score;
		dispatch('change', { score });
	}

	function handleSubmit() {
		if (disabled || value === null) {
			return;
		}

		dispatch('submit', { score: value });
	}
</script>

<section class="card space-y-4">
	<div class="space-y-1">
		<h3 class="text-lg font-semibold">Score (1-10)</h3>
		{#if bothSubmitted}
			<p class="text-sm text-stone-400">
				You: {myScore ?? '—'} · Partner: {partnerScore ?? '—'}
			</p>
		{:else if myScore !== null}
			<p class="text-sm text-stone-400">
				You scored {myScore}. Waiting for partner score.
			</p>
		{:else}
			<p class="text-sm text-stone-400">Scores stay hidden until both people vote.</p>
		{/if}
	</div>

	{#if !bothSubmitted && myScore === null}
		<div class="grid grid-cols-5 gap-2 sm:grid-cols-10">
			{#each scores as score}
				<button
					type="button"
					class={`rounded-lg border px-3 py-2 text-sm transition ${buttonClass(score)}`}
					on:click={() => selectScore(score)}
					disabled={disabled}
				>
					{score}
				</button>
			{/each}
		</div>

		{#if showSubmit}
			<button class="btn-primary w-full sm:w-auto" type="button" on:click={handleSubmit} disabled={disabled || value === null}>
				Submit score
			</button>
		{/if}
	{/if}
</section>
