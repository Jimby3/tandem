<script lang="ts">
  import { browser } from '$app/environment';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { onMount } from 'svelte';
  import type { Socket } from 'socket.io-client';
  import SessionLobby from '$lib/components/SessionLobby.svelte';
  import SwipeCard from '$lib/components/SwipeCard.svelte';
  import WinnerDisplay from '$lib/components/WinnerDisplay.svelte';
  import { decisionStore } from '$lib/stores/decision.js';
  import { socket } from '$lib/stores/socket.js';
  import type { DecisionSession } from '$lib/types.js';
  import {
    getCurrentPair,
    getModeLabel,
    getVoteTargetItemId,
    parseSessionId,
    type SwipeVoteDetail
  } from './session-state.js';

  type DecisionVoteCastPayload = {
    sessionId?: number;
    itemId?: number;
    currentPair?: DecisionSession['items'];
  };

  let isLoadingSession = false;
  let isVoting = false;
  let errorMessage = '';
  let unsubscribeSocketStore: (() => void) | null = null;
  let detachSocketHandlers: (() => void) | null = null;

  $: sessionId = parseSessionId($page.url.searchParams.get('id'));
  $: currentSession =
    $decisionStore && sessionId !== null && $decisionStore.id === sessionId ? $decisionStore : null;
  $: currentPair = getCurrentPair(currentSession);
  $: modeLabel = getModeLabel(currentSession?.mode ?? '');

  function toErrorMessage(error: unknown) {
    if (error instanceof Error && error.message.trim().length > 0) {
      return error.message;
    }

    return 'Something went wrong. Please try again.';
  }

  async function readErrorMessage(response: Response) {
    const responseForJson = typeof response.clone === 'function' ? response.clone() : response;
    try {
      const payload = (await responseForJson.json()) as { error?: unknown };
      if (typeof payload.error === 'string' && payload.error.trim().length > 0) {
        return payload.error;
      }
    } catch {
      // fall through to text fallback
    }

    const responseForText = typeof response.clone === 'function' ? response.clone() : response;
    try {
      const text = await responseForText.text();
      if (text.trim().length > 0) {
        return text;
      }
    } catch {
      // fall through to status fallback
    }

    return `Request failed with status ${response.status}`;
  }

  function sessionPayloadMatchesId(payload: unknown, expectedSessionId: number): payload is DecisionSession {
    if (!payload || typeof payload !== 'object') {
      return false;
    }

    const maybeId = (payload as { id?: unknown }).id;
    return typeof maybeId === 'number' && maybeId === expectedSessionId;
  }

  function votePayloadMatchesId(
    payload: unknown,
    expectedSessionId: number
  ): payload is DecisionVoteCastPayload {
    if (!payload || typeof payload !== 'object') {
      return false;
    }

    return (payload as { sessionId?: unknown }).sessionId === expectedSessionId;
  }

  function updateSession(session: DecisionSession) {
    const event = session.status === 'complete' ? 'decisionSessionComplete' : 'decisionSessionUpdated';
    decisionStore.handleSocketEvent(event, session);
  }

  async function refreshSession(showLoading = false) {
    if (sessionId === null) {
      errorMessage = 'Session id is missing or invalid.';
      decisionStore.clear();
      return;
    }

    if (showLoading) {
      isLoadingSession = true;
    }

    errorMessage = '';

    try {
      const response = await fetch(`/api/decisions/${sessionId}`);
      if (!response.ok) {
        throw new Error(await readErrorMessage(response));
      }

      const session = (await response.json()) as DecisionSession;
      updateSession(session);
    } catch (error) {
      errorMessage = toErrorMessage(error);
    } finally {
      if (showLoading) {
        isLoadingSession = false;
      }
    }
  }

  function attachSocketHandlers(io: Socket) {
    const handleSessionUpdated = (payload: unknown) => {
      if (sessionId === null || !sessionPayloadMatchesId(payload, sessionId)) {
        return;
      }

      decisionStore.handleSocketEvent('decisionSessionUpdated', payload);
    };

    const handleVoteCast = (payload: unknown) => {
      if (sessionId === null || !votePayloadMatchesId(payload, sessionId)) {
        return;
      }

      decisionStore.handleSocketEvent('decisionVoteCast', payload);
      void refreshSession();
    };

    const handleSessionComplete = (payload: unknown) => {
      if (sessionId === null || !sessionPayloadMatchesId(payload, sessionId)) {
        return;
      }

      decisionStore.handleSocketEvent('decisionSessionComplete', payload);
    };

    io.on('decisionSessionUpdated', handleSessionUpdated);
    io.on('decisionVoteCast', handleVoteCast);
    io.on('decisionSessionComplete', handleSessionComplete);

    return () => {
      io.off('decisionSessionUpdated', handleSessionUpdated);
      io.off('decisionVoteCast', handleVoteCast);
      io.off('decisionSessionComplete', handleSessionComplete);
    };
  }

  onMount(() => {
    if (!browser) {
      return;
    }

    if (sessionId === null) {
      errorMessage = 'Session id is missing or invalid.';
      decisionStore.clear();
      return;
    }

    void refreshSession(true);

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
      decisionStore.clear();
    };
  });

  async function handleVote(event: CustomEvent<SwipeVoteDetail>) {
    if (isVoting || !currentSession || !currentPair) {
      return;
    }

    const targetItemId = getVoteTargetItemId(currentPair, event.detail);
    if (targetItemId === null) {
      errorMessage = 'Unable to cast vote right now.';
      return;
    }

    isVoting = true;
    errorMessage = '';

    try {
      await decisionStore.vote(currentSession.id, targetItemId);
      await refreshSession();
    } catch (error) {
      errorMessage = toErrorMessage(error);
    } finally {
      isVoting = false;
    }
  }

  async function handleDone() {
    decisionStore.clear();
    await goto('/right-now');
  }

  async function handleSchedule(event: CustomEvent<number>) {
    await goto(`/activities/${event.detail}`);
  }

  async function handleLobbyCancel() {
    decisionStore.clear();
    await goto('/right-now');
  }
</script>

<svelte:head>
  <title>Right Now Session</title>
</svelte:head>

<section class="mx-auto max-w-5xl space-y-4 px-4 pb-24 pt-8">
  <div class="space-y-1">
    <a class="text-sm text-stone-400 transition hover:text-stone-200" href="/right-now">← Right Now</a>
    <p class="text-sm uppercase tracking-[0.2em] text-warm-300">Right Now</p>
    <h1 class="text-2xl font-semibold text-stone-100">Live decision</h1>
  </div>

  {#if errorMessage}
    <div class="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
      {errorMessage}
    </div>
  {/if}

  {#if isLoadingSession}
    <section class="card mx-auto max-w-xl space-y-2 text-center">
      <h2 class="text-xl font-semibold text-stone-100">Loading session…</h2>
      <p class="text-sm text-stone-400">Getting the latest pair.</p>
    </section>
  {:else if sessionId === null}
    <section class="card mx-auto max-w-xl space-y-2 text-center">
      <h2 class="text-xl font-semibold text-stone-100">Session unavailable</h2>
      <p class="text-sm text-stone-400">The session id is missing or invalid.</p>
    </section>
  {:else if !currentSession}
    <section class="card mx-auto max-w-xl space-y-2 text-center">
      <h2 class="text-xl font-semibold text-stone-100">Session unavailable</h2>
      <p class="text-sm text-stone-400">We couldn&apos;t load this session.</p>
    </section>
  {:else if currentSession.status === 'complete'}
    <WinnerDisplay
      mode={currentSession.mode}
      winner={currentSession.winner_data}
      on:done={handleDone}
      on:schedule={handleSchedule}
    />
  {:else if currentPair}
    <div class="grid gap-4 md:grid-cols-2">
      {#each currentPair as item (item.id)}
        <SwipeCard {item} disabled={isVoting} on:vote={handleVote} />
      {/each}
    </div>
    {#if isVoting}
      <p class="text-center text-sm text-stone-400">Casting your vote…</p>
    {/if}
  {:else}
    <SessionLobby {modeLabel} on:cancel={handleLobbyCancel} />
  {/if}
</section>
