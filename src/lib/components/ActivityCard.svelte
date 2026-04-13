<script lang="ts">
	import type { Activity, ActivityStatus, EffortLevel, LocationType } from '$lib/types.js';

	export let activity: Activity;
	export let onClick: (() => void) | undefined = undefined;

	const statusClasses: Record<ActivityStatus, string> = {
		scoring: 'border-warm-400/40 bg-warm-500/10 text-warm-200',
		ready: 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200',
		scheduled: 'border-sky-400/40 bg-sky-500/10 text-sky-200',
		done: 'border-violet-400/40 bg-violet-500/10 text-violet-200',
		archived: 'border-stone-600 bg-stone-800/80 text-stone-300'
	};

	const statusLabels: Record<ActivityStatus, string> = {
		scoring: 'Scoring',
		ready: 'Ready',
		scheduled: 'Scheduled',
		done: 'Done',
		archived: 'Archived'
	};

	const effortLabels: Record<EffortLevel, string> = {
		low: 'Low effort',
		medium: 'Medium effort',
		high: 'High effort'
	};

	const locationLabels: Record<LocationType, string> = {
		home: 'Home',
		out: 'Out'
	};

	function formatAverage(score: number | null) {
		if (score === null) {
			return '—';
		}

		return Number.isInteger(score) ? `${score}` : score.toFixed(1);
	}

	function handleClick() {
		onClick?.();
	}
</script>

<button
	type="button"
	class="card w-full space-y-4 text-left transition-colors"
	class:hover:border-stone-600={Boolean(onClick)}
	class:cursor-pointer={Boolean(onClick)}
	class:cursor-default={!onClick}
	on:click={handleClick}
	disabled={!onClick}
>
	<div class="flex items-start justify-between gap-3">
		<div class="space-y-1">
			<h3 class="text-lg font-semibold text-stone-100">{activity.title}</h3>
			{#if activity.description}
				<p class="text-sm text-stone-300">{activity.description}</p>
			{/if}
		</div>
		<span
			class={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${statusClasses[activity.status]}`}
		>
			{statusLabels[activity.status]}
		</span>
	</div>

	<div class="flex flex-wrap gap-2 text-xs text-stone-300">
		<span class="rounded-full border border-stone-700 px-2.5 py-1">{effortLabels[activity.effort_level]}</span>
		<span class="rounded-full border border-stone-700 px-2.5 py-1">{locationLabels[activity.location_type]}</span>
		{#if activity.duration_minutes !== null}
			<span class="rounded-full border border-stone-700 px-2.5 py-1">{activity.duration_minutes} min</span>
		{/if}
	</div>

	{#if activity.tags.length > 0}
		<div class="flex flex-wrap gap-2">
			{#each activity.tags as tag}
				<span class="rounded-full border border-warm-400/40 bg-warm-500/10 px-2.5 py-1 text-xs text-warm-200">
					#{tag}
				</span>
			{/each}
		</div>
	{/if}

	<div class="rounded-xl border border-stone-800/80 bg-stone-950/70 p-3 text-sm">
		{#if activity.my_score !== null && activity.partner_score !== null}
			<p class="font-medium text-stone-100">
				You {activity.my_score} · Partner {activity.partner_score}
			</p>
			<p class="text-xs text-stone-400">Average {formatAverage(activity.avg_score)} ({activity.score_count} scores)</p>
		{:else if activity.my_score !== null}
			<p class="font-medium text-stone-100">You scored {activity.my_score}</p>
			<p class="text-xs text-stone-400">Waiting for partner score reveal.</p>
		{:else}
			<p class="font-medium text-stone-100">No score yet</p>
			<p class="text-xs text-stone-400">Scores reveal after both people submit.</p>
		{/if}
	</div>
</button>
