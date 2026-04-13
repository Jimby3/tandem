<script lang="ts">
	import type { DecisionItem } from '$lib/types.js';

	type WatchSnapshot = {
		title: string;
		year: string;
		rating: string;
		summary: string;
		durationMinutes: number | null;
		thumbUrl: string;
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

	function toPositiveInt(value: unknown) {
		const parsed = asFiniteNumber(value);
		if (parsed === null || parsed <= 0) {
			return null;
		}

		return Math.round(parsed);
	}

	function toDurationMinutesFromMilliseconds(value: unknown) {
		const parsed = asFiniteNumber(value);
		if (parsed === null || parsed <= 0) {
			return null;
		}

		return Math.ceil(parsed / 60000);
	}

	function toWatchSnapshot(itemData: Record<string, unknown>): WatchSnapshot {
		return {
			title: asNonEmptyString(itemData.title) ?? 'Untitled',
			year: asNonEmptyString(itemData.year) ?? '',
			rating: asNonEmptyString(itemData.content_rating) ?? asNonEmptyString(itemData.rating) ?? '',
			summary: asNonEmptyString(itemData.summary) ?? '',
			durationMinutes:
				toDurationMinutesFromMilliseconds(itemData.duration_ms) ??
				toPositiveInt(itemData.duration_minutes) ??
				toPositiveInt(itemData.duration),
			thumbUrl: asNonEmptyString(itemData.thumb_url) ?? asNonEmptyString(itemData.thumb) ?? ''
		};
	}

	function formatDuration(minutes: number) {
		if (minutes < 60) {
			return `${minutes} min`;
		}

		const hours = Math.floor(minutes / 60);
		const remainingMinutes = minutes % 60;
		return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
	}

	$: snapshot = toWatchSnapshot(item.item_data);
</script>

<div class="space-y-4">
	{#if snapshot.thumbUrl}
		<img
			class="h-44 w-full rounded-xl border border-stone-800/80 object-cover"
			src={snapshot.thumbUrl}
			alt={snapshot.title}
			loading="lazy"
		/>
	{/if}

	<div class="space-y-1">
		<h3 class="text-xl font-semibold text-stone-100">{snapshot.title}</h3>
		{#if snapshot.summary}
			<p class="text-sm text-stone-300">{snapshot.summary}</p>
		{/if}
	</div>

	<div class="flex flex-wrap gap-2 text-xs text-stone-300">
		{#if snapshot.year}
			<span class="rounded-full border border-stone-700 px-2.5 py-1">{snapshot.year}</span>
		{/if}
		{#if snapshot.rating}
			<span class="rounded-full border border-stone-700 px-2.5 py-1">{snapshot.rating}</span>
		{/if}
		{#if snapshot.durationMinutes !== null}
			<span class="rounded-full border border-stone-700 px-2.5 py-1">
				{formatDuration(snapshot.durationMinutes)}
			</span>
		{/if}
	</div>
</div>
