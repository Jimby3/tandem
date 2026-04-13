<script lang="ts">
	import { createEventDispatcher } from 'svelte';

	type WinnerSnapshot = {
		title: string;
		details: string;
		imageUrl: string;
		meta: string[];
		activityId: number | null;
	};

	const dispatch = createEventDispatcher<{
		done: void;
		schedule: number;
	}>();

	export let mode = '';
	export let winner: Record<string, unknown> | null = null;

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

	function asPositiveInt(value: unknown) {
		const parsed = asFiniteNumber(value);
		if (parsed === null || parsed <= 0) {
			return null;
		}

		return Math.round(parsed);
	}

	function formatAverage(score: number) {
		return Number.isInteger(score) ? `${score}` : score.toFixed(1);
	}

	function formatMinutes(minutes: number) {
		if (minutes < 60) {
			return `${minutes} min`;
		}

		const hours = Math.floor(minutes / 60);
		const remainder = minutes % 60;
		return remainder > 0 ? `${hours}h ${remainder}m` : `${hours}h`;
	}

	function formatDurationFromMinutes(value: unknown) {
		const minutes = asPositiveInt(value);
		if (minutes === null) {
			return null;
		}

		return formatMinutes(minutes);
	}

	function formatDurationFromMilliseconds(value: unknown) {
		const milliseconds = asFiniteNumber(value);
		if (milliseconds === null || milliseconds <= 0) {
			return null;
		}

		return formatMinutes(Math.ceil(milliseconds / 60000));
	}

	function toSnapshot(winnerData: Record<string, unknown> | null): WinnerSnapshot {
		if (!winnerData) {
			return {
				title: 'Winner selected',
				details: '',
				imageUrl: '',
				meta: [],
				activityId: null
			};
		}

		const avgScore = asFiniteNumber(winnerData.avg_score);
		const duration =
			formatDurationFromMinutes(winnerData.duration_minutes) ??
			formatDurationFromMilliseconds(winnerData.duration_ms) ??
			formatDurationFromMinutes(winnerData.duration);
		const year = asNonEmptyString(winnerData.year);
		const rating = asNonEmptyString(winnerData.content_rating) ?? asNonEmptyString(winnerData.rating);
		const effort = asNonEmptyString(winnerData.effort_level);
		const location = asNonEmptyString(winnerData.location_type);

		const meta = [
			year,
			rating,
			duration,
			effort ? `Effort: ${effort}` : null,
			location ? `Location: ${location}` : null,
			avgScore === null ? null : `Avg score ${formatAverage(avgScore)}`
		].filter((entry): entry is string => entry !== null);

		return {
			title: asNonEmptyString(winnerData.title) ?? 'Winner selected',
			details: asNonEmptyString(winnerData.description) ?? asNonEmptyString(winnerData.summary) ?? '',
			imageUrl: asNonEmptyString(winnerData.photo_url) ?? asNonEmptyString(winnerData.thumb_url) ?? '',
			meta,
			activityId: asPositiveInt(winnerData.id)
		};
	}

	function formatModeLabel(value: string) {
		if (value === 'activities') {
			return 'Activity Winner';
		}

		if (value === 'watch') {
			return 'Watch Winner';
		}

		return 'Winner';
	}

	function handleDone() {
		dispatch('done');
	}

	function handleSchedule() {
		if (snapshot.activityId === null) {
			return;
		}

		dispatch('schedule', snapshot.activityId);
	}

	$: snapshot = toSnapshot(winner);
	$: canScheduleActivity = mode === 'activities' && snapshot.activityId !== null;
	$: modeLabel = formatModeLabel(mode);
</script>

<section class="card space-y-5">
	<div class="space-y-2 text-center">
		<p class="text-sm uppercase tracking-[0.2em] text-warm-300">{modeLabel}</p>
		<h2 class="text-2xl font-semibold text-stone-100">{snapshot.title}</h2>
		{#if snapshot.details}
			<p class="text-sm text-stone-300">{snapshot.details}</p>
		{/if}
	</div>

	{#if snapshot.imageUrl}
		<img
			class="h-52 w-full rounded-xl border border-stone-800/80 object-cover"
			src={snapshot.imageUrl}
			alt={snapshot.title}
			loading="lazy"
		/>
	{/if}

	{#if snapshot.meta.length > 0}
		<div class="flex flex-wrap justify-center gap-2 text-xs text-stone-300">
			{#each snapshot.meta as detail}
				<span class="rounded-full border border-stone-700 px-2.5 py-1">{detail}</span>
			{/each}
		</div>
	{/if}

	<div class="flex flex-wrap justify-center gap-2">
		{#if canScheduleActivity}
			<button class="btn-primary" type="button" on:click={handleSchedule}>Schedule activity</button>
			<button class="btn-ghost" type="button" on:click={handleDone}>Done</button>
		{:else}
			<button class="btn-primary" type="button" on:click={handleDone}>Done</button>
		{/if}
	</div>
</section>
