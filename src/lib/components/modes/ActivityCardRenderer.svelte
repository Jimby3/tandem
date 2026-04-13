<script lang="ts">
	import type { DecisionItem } from '$lib/types.js';

	type ActivitySnapshot = {
		title: string;
		description: string;
		effortLabel: string;
		locationLabel: string;
		durationMinutes: number | null;
		tags: string[];
		avgScore: number | null;
		photoUrl: string;
	};

	export let item: DecisionItem;

	function asNonEmptyString(value: unknown) {
		return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
	}

	function asFiniteNumber(value: unknown) {
		if (typeof value === 'number' && Number.isFinite(value)) {
			return value;
		}

		if (typeof value === 'string' && value.trim().length > 0) {
			const parsed = Number(value);
			return Number.isFinite(parsed) ? parsed : null;
		}

		return null;
	}

	function asPositiveInteger(value: unknown) {
		const parsed = asFiniteNumber(value);
		if (parsed === null || parsed <= 0) {
			return null;
		}

		return Math.round(parsed);
	}

	function asStringArray(value: unknown) {
		if (!Array.isArray(value)) {
			return [] as string[];
		}

		return value
			.map((entry) => asNonEmptyString(entry))
			.filter((entry): entry is string => entry !== null);
	}

	function formatEffortLabel(value: string | null) {
		switch (value) {
			case 'low':
				return 'Low effort';
			case 'medium':
				return 'Medium effort';
			case 'high':
				return 'High effort';
			default:
				return 'Effort unknown';
		}
	}

	function formatLocationLabel(value: string | null) {
		switch (value) {
			case 'home':
				return 'Home';
			case 'out':
				return 'Out';
			default:
				return 'Location unknown';
		}
	}

	function toActivitySnapshot(itemData: Record<string, unknown>): ActivitySnapshot {
		const effortValue = asNonEmptyString(itemData.effort_level) ?? asNonEmptyString(itemData.effort);
		const locationValue = asNonEmptyString(itemData.location_type) ?? asNonEmptyString(itemData.location);

		return {
			title: asNonEmptyString(itemData.title) ?? 'Untitled activity',
			description: asNonEmptyString(itemData.description) ?? '',
			effortLabel: formatEffortLabel(effortValue),
			locationLabel: formatLocationLabel(locationValue),
			durationMinutes: asPositiveInteger(itemData.duration_minutes),
			tags: asStringArray(itemData.tags),
			avgScore: asFiniteNumber(itemData.avg_score),
			photoUrl: asNonEmptyString(itemData.photo_url) ?? ''
		};
	}

	function formatAverage(score: number) {
		return Number.isInteger(score) ? `${score}` : score.toFixed(1);
	}

	$: snapshot = toActivitySnapshot(item.item_data);
</script>

<div class="space-y-4">
	{#if snapshot.photoUrl}
		<img
			class="h-44 w-full rounded-xl border border-stone-800/80 object-cover"
			src={snapshot.photoUrl}
			alt={snapshot.title}
			loading="lazy"
		/>
	{/if}

	<div class="space-y-1">
		<h3 class="text-xl font-semibold text-stone-100">{snapshot.title}</h3>
		{#if snapshot.description}
			<p class="text-sm text-stone-300">{snapshot.description}</p>
		{/if}
	</div>

	<div class="flex flex-wrap gap-2 text-xs text-stone-300">
		<span class="rounded-full border border-stone-700 px-2.5 py-1">{snapshot.effortLabel}</span>
		<span class="rounded-full border border-stone-700 px-2.5 py-1">{snapshot.locationLabel}</span>
		{#if snapshot.durationMinutes !== null}
			<span class="rounded-full border border-stone-700 px-2.5 py-1">{snapshot.durationMinutes} min</span>
		{/if}
		{#if snapshot.avgScore !== null}
			<span class="rounded-full border border-warm-400/40 bg-warm-500/10 px-2.5 py-1 text-warm-200">
				Avg {formatAverage(snapshot.avgScore)}
			</span>
		{/if}
	</div>

	{#if snapshot.tags.length > 0}
		<div class="flex flex-wrap gap-2">
			{#each snapshot.tags as tag}
				<span class="rounded-full border border-warm-400/40 bg-warm-500/10 px-2.5 py-1 text-xs text-warm-200">
					#{tag}
				</span>
			{/each}
		</div>
	{/if}
</div>
