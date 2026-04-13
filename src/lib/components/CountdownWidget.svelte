<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import type { Schedule } from '$lib/types.js';
	import { formatCountdown, formatScheduleDate } from './countdown.js';

	type UpcomingSchedule = Schedule & { activity_title: string };

	const COUNTDOWN_REFRESH_MS = 30_000;

	export let schedule: UpcomingSchedule;

	let now = new Date();
	let countdownInterval: ReturnType<typeof setInterval> | null = null;

	$: formattedDate = formatScheduleDate(schedule.proposed_time);
	$: countdown = formatCountdown(schedule.proposed_time, now);

	function refreshCountdown() {
		now = new Date();
	}

	onMount(() => {
		refreshCountdown();
		countdownInterval = setInterval(refreshCountdown, COUNTDOWN_REFRESH_MS);
	});

	onDestroy(() => {
		if (countdownInterval) {
			clearInterval(countdownInterval);
		}
	});
</script>

<div class="card space-y-4">
	<div class="flex items-start justify-between gap-3">
		<div class="space-y-1">
			<p class="text-sm uppercase tracking-[0.2em] text-warm-300">Upcoming schedule</p>
			<h2 class="text-xl font-semibold text-stone-100">{schedule.activity_title}</h2>
			<p class="text-sm text-stone-300">{formattedDate}</p>
		</div>

		<div class="rounded-xl border border-warm-400/40 bg-warm-500/10 px-3 py-2 text-right">
			<p class="text-xs uppercase tracking-[0.12em] text-warm-300">Starts in</p>
			<p class="text-lg font-semibold text-warm-100">{countdown}</p>
		</div>
	</div>
</div>
