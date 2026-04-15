<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import type { ActivityFilters, ActivityStatus, EffortLevel, LocationType } from '$lib/types.js';

	type LegacyFilters = {
		effort?: EffortLevel;
		location?: LocationType;
	};

	type FilterValue = Partial<ActivityFilters> & LegacyFilters;

	const dispatch = createEventDispatcher<{
		change: ActivityFilters;
	}>();

	export let filters: FilterValue = {};
	export let availableTags: string[] = [];

	const efforts: Array<EffortLevel | undefined> = [undefined, 'low', 'medium', 'high'];
	const locations: Array<LocationType | undefined> = [undefined, 'home', 'out'];
	const statuses: Array<ActivityStatus | undefined> = [
		undefined,
		'scoring',
		'ready',
		'scheduled',
		'done',
		'archived'
	];

	let normalizedFilters: ActivityFilters = {};

	$: normalizedFilters = normalizeFilters(filters);

	function normalizeFilters(value: FilterValue): ActivityFilters {
		return {
			effort_level: value.effort_level ?? value.effort,
			location_type: value.location_type ?? value.location,
			status: value.status,
			tags: value.tags ?? []
		};
	}

	function emitFilter(next: Partial<ActivityFilters>) {
		dispatch('change', {
			...normalizedFilters,
			...next
		});
	}

	function clearFilters() {
		dispatch('change', {});
	}

	function toggleTag(tag: string) {
		const current = normalizedFilters.tags ?? [];
		const next = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag];
		emitFilter({ tags: next });
	}

	function chipClass(active: boolean) {
		return active
			? 'border-warm-300 bg-warm-500 text-stone-950'
			: 'border-stone-700 bg-stone-900 text-stone-200 hover:border-warm-400 hover:text-warm-200';
	}
</script>

<section class="card space-y-4">
	<div class="space-y-2">
		<p class="text-xs uppercase tracking-[0.2em] text-stone-400">Effort</p>
		<div class="flex flex-wrap gap-2">
			{#each efforts as option}
				<button
					type="button"
					class={`rounded-full border px-3 py-1 text-sm transition ${chipClass(normalizedFilters.effort_level === option)}`}
					on:click={() => emitFilter({ effort_level: option })}
				>
					{option ?? 'All'}
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-2">
		<p class="text-xs uppercase tracking-[0.2em] text-stone-400">Location</p>
		<div class="flex flex-wrap gap-2">
			{#each locations as option}
				<button
					type="button"
					class={`rounded-full border px-3 py-1 text-sm transition ${chipClass(normalizedFilters.location_type === option)}`}
					on:click={() => emitFilter({ location_type: option })}
				>
					{option ?? 'All'}
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-2">
		<p class="text-xs uppercase tracking-[0.2em] text-stone-400">Status</p>
		<div class="flex flex-wrap gap-2">
			{#each statuses as option}
				<button
					type="button"
					class={`rounded-full border px-3 py-1 text-sm capitalize transition ${chipClass(normalizedFilters.status === option)}`}
					on:click={() => emitFilter({ status: option })}
				>
					{option ?? 'All'}
				</button>
			{/each}
		</div>
	</div>

	{#if availableTags.length > 0}
		<div class="space-y-2">
			<p class="text-xs uppercase tracking-[0.2em] text-stone-400">Tags</p>
			<div class="flex flex-wrap gap-2">
				{#each availableTags as tag}
					<button
						type="button"
						class={`rounded-full border px-3 py-1 text-sm transition ${chipClass((normalizedFilters.tags ?? []).includes(tag))}`}
						on:click={() => toggleTag(tag)}
					>
						{tag}
					</button>
				{/each}
			</div>
		</div>
	{/if}

	<div>
		<button class="btn-ghost text-sm" type="button" on:click={clearFilters}>
			Clear filters
		</button>
	</div>
</section>
