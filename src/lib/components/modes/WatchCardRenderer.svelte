<script lang="ts">
	import type { DecisionItem } from '$lib/types.js';

	export let item: DecisionItem;

	function str(value: unknown): string {
		return typeof value === 'string' && value.trim().length > 0 ? value.trim() : '';
	}

	function num(value: unknown): number | null {
		if (typeof value === 'number' && Number.isFinite(value) && value > 0) return value;
		if (typeof value === 'string') {
			const p = Number(value);
			if (Number.isFinite(p) && p > 0) return p;
		}
		return null;
	}

	function formatDuration(minutes: number) {
		if (minutes < 60) return `${minutes}m`;
		const h = Math.floor(minutes / 60);
		const m = minutes % 60;
		return m > 0 ? `${h}h ${m}m` : `${h}h`;
	}

	$: d = item.item_data;
	$: title = str(d.title) || 'Untitled';
	$: type = str(d.type);
	$: year = str(d.year);
	$: rating = str(d.content_rating);
	$: summary = str(d.summary);
	$: thumbUrl = str(d.thumb_url);
	$: genres = Array.isArray(d.genres) ? (d.genres as string[]) : [];
	$: durationMinutes = num(d.duration_minutes);
</script>

<div class="overflow-hidden rounded-2xl border border-stone-800/80 bg-stone-900/80 shadow-lg">
	{#if thumbUrl}
		<div class="relative h-56 w-full overflow-hidden bg-stone-900">
			<img
				class="h-full w-full object-cover"
				src={thumbUrl}
				alt={title}
				loading="lazy"
			/>
			<div class="absolute inset-0 bg-gradient-to-t from-stone-900 via-stone-900/40 to-transparent"></div>
			<div class="absolute bottom-0 left-0 right-0 p-4">
				<div class="flex items-end justify-between gap-2">
					<h3 class="text-lg font-bold leading-tight text-white drop-shadow">{title}</h3>
					{#if type}
						<span class="shrink-0 rounded-full border border-sky-400/40 bg-sky-500/20 px-2 py-0.5 text-xs font-medium capitalize text-sky-200">
							{type === 'show' ? 'Show' : 'Movie'}
						</span>
					{/if}
				</div>
			</div>
		</div>
	{/if}

	<div class="space-y-3 p-4">
		{#if !thumbUrl}
			<div class="flex items-start justify-between gap-2">
				<h3 class="text-lg font-bold text-stone-100">{title}</h3>
				{#if type}
					<span class="shrink-0 rounded-full border border-sky-400/40 bg-sky-500/20 px-2 py-0.5 text-xs font-medium capitalize text-sky-200">
						{type === 'show' ? 'Show' : 'Movie'}
					</span>
				{/if}
			</div>
		{/if}

		<div class="flex flex-wrap gap-1.5">
			{#if year}
				<span class="rounded-full border border-stone-700 px-2.5 py-0.5 text-xs text-stone-300">{year}</span>
			{/if}
			{#if rating}
				<span class="rounded-full border border-stone-700 px-2.5 py-0.5 text-xs text-stone-300">{rating}</span>
			{/if}
			{#if durationMinutes !== null}
				<span class="rounded-full border border-stone-700 px-2.5 py-0.5 text-xs text-stone-300">{formatDuration(durationMinutes)}</span>
			{/if}
		</div>

		{#if summary}
			<p class="line-clamp-3 text-sm text-stone-300">{summary}</p>
		{/if}

		{#if genres.length > 0}
			<div class="flex flex-wrap gap-1.5">
				{#each genres as genre}
					<span class="rounded-full border border-sky-400/30 bg-sky-500/10 px-2.5 py-0.5 text-xs text-sky-300">{genre}</span>
				{/each}
			</div>
		{/if}
	</div>
</div>
