<script lang="ts">
	import { createEventDispatcher } from 'svelte';

	const dispatch = createEventDispatcher<{
		cancel: void;
	}>();

	export let modeLabel = 'Decision mode';

	function handleCancel() {
		dispatch('cancel');
	}
</script>

<section class="card mx-auto max-w-xl space-y-5 text-center">
	<p class="text-sm uppercase tracking-[0.2em] text-warm-300">{modeLabel}</p>
	<div class="space-y-2">
		<h2 class="text-2xl font-semibold text-stone-100">Waiting for your partner…</h2>
		<p class="text-sm text-stone-400">Hang tight while the session gets ready.</p>
	</div>
	<div class="flex justify-center">
		<span class="h-2.5 w-2.5 animate-pulse rounded-full bg-warm-300" aria-hidden="true"></span>
	</div>
	<div class="flex justify-center">
		<button class="btn-ghost" type="button" on:click={handleCancel}>Cancel</button>
	</div>
</section>
