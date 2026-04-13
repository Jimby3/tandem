<script lang="ts">
import { onMount } from 'svelte';
import type { Socket } from 'socket.io-client';
import CountdownWidget from '$lib/components/CountdownWidget.svelte';
import { scheduleStore } from '$lib/stores/schedule.js';
import { socket } from '$lib/stores/socket.js';
import {
normalizeUpcoming,
resolveDisplayedUpcoming,
toCountdownSchedule,
type UpcomingSchedulePayload
} from './home-page-state.js';

type PageData = {
upcoming: UpcomingSchedulePayload | null;
};

export let data: PageData;

let hasSuccessfulClientRefresh = false;
let unsubscribeSocketStore: (() => void) | null = null;
let detachSocketHandlers: (() => void) | null = null;

$: initialUpcoming = normalizeUpcoming(data.upcoming);
$: displayedUpcoming = resolveDisplayedUpcoming(
initialUpcoming,
$scheduleStore,
hasSuccessfulClientRefresh
);
$: countdownSchedule = toCountdownSchedule(displayedUpcoming);

async function refreshUpcomingFromClient() {
try {
await scheduleStore.fetchUpcoming();
hasSuccessfulClientRefresh = true;
} catch {}
}

function attachSocketHandlers(io: Socket) {
const handleScheduleConfirmed = (_payload: unknown) => {
void refreshUpcomingFromClient();
};
const handleScheduleCancelled = (_payload: unknown) => {
void refreshUpcomingFromClient();
};
const handleScheduleAutoCompleted = (_payload: unknown) => {
void refreshUpcomingFromClient();
};

io.on('scheduleConfirmed', handleScheduleConfirmed);
io.on('scheduleCancelled', handleScheduleCancelled);
io.on('scheduleAutoCompleted', handleScheduleAutoCompleted);

return () => {
io.off('scheduleConfirmed', handleScheduleConfirmed);
io.off('scheduleCancelled', handleScheduleCancelled);
io.off('scheduleAutoCompleted', handleScheduleAutoCompleted);
};
}

onMount(() => {
void refreshUpcomingFromClient();

unsubscribeSocketStore = socket.subscribe((io) => {
detachSocketHandlers?.();
detachSocketHandlers = null;
if (io) {
detachSocketHandlers = attachSocketHandlers(io);
}
});

return () => {
unsubscribeSocketStore?.();
detachSocketHandlers?.();
};
});
</script>

<svelte:head>
<title>Home</title>
</svelte:head>

<section class="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-3xl flex-col justify-center space-y-4 px-4 pb-24 pt-8">
<div class="space-y-1">
<p class="text-sm uppercase tracking-[0.2em] text-warm-300">Home</p>
<h1 class="text-3xl font-semibold text-stone-100">Home</h1>
</div>

{#if countdownSchedule}
<CountdownWidget schedule={countdownSchedule} />
{:else}
<div class="card space-y-3">
<h2 class="text-xl font-semibold text-stone-100">Nothing scheduled yet</h2>
<p class="text-stone-300">Start a Right Now session to pick your next activity together.</p>
<a class="btn-primary inline-flex w-fit" href="/right-now">Right Now</a>
</div>
{/if}
</section>
