<script lang="ts">
	import { createEventDispatcher } from 'svelte';

	const dispatch = createEventDispatcher<{ dismiss: void }>();

	function dismissPrompt() {
		dispatch('dismiss');
	}
</script>

<div class="fixed bottom-24 left-4 right-4 z-50 card border-warm-700 p-4 shadow-warm">
	<div class="flex items-start gap-3">
		<span class="mt-0.5 shrink-0 text-2xl" aria-hidden="true">📱</span>
		<div class="flex-1">
			<p class="text-sm font-semibold text-stone-100">Add Tandem to your Home Screen</p>
			<p class="mt-1 text-xs text-stone-400">
				Tap <strong class="text-stone-300">Share</strong> then
				<strong class="text-stone-300">Add to Home Screen</strong> to enable notifications.
			</p>
		</div>
		<button
			type="button"
			on:click={dismissPrompt}
			class="shrink-0 text-lg leading-none text-stone-600 hover:text-stone-400"
			aria-label="Dismiss install prompt"
		>
			✕
		</button>
	</div>
</div>
