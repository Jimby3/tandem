<script lang="ts">
  import { goto } from '$app/navigation';
  import { decisionStore } from '$lib/stores/decision.js';

  type RightNowMode = 'activities' | 'watch';

  type ModeOption = {
    id: RightNowMode;
    label: string;
    description: string;
  };

  const modeOptions: ModeOption[] = [
    {
      id: 'activities',
      label: 'Activities',
      description: 'Choose what to do together right now.'
    },
    {
      id: 'watch',
      label: 'Watch',
      description: 'Pick something to watch together.'
    }
  ];

  let selectedMode: RightNowMode = 'activities';
  let isStarting = false;
  let errorMessage = '';

  function modeCardClass(optionId: RightNowMode) {
    const isSelected = selectedMode === optionId;
    return `card space-y-1 border text-left transition ${
      isSelected ? 'border-warm-400/70 bg-warm-500/10' : ''
    }`;
  }

  function toErrorMessage(error: unknown) {
    if (error instanceof Error && error.message.trim().length > 0) {
      return error.message;
    }

    return 'Unable to start a Right Now session.';
  }

  async function startRightNowSession() {
    isStarting = true;
    errorMessage = '';

    try {
      const session = await decisionStore.startSession(selectedMode, {});
      await goto(`/right-now/session?id=${session.id}`);
    } catch (error) {
      errorMessage = toErrorMessage(error);
    } finally {
      isStarting = false;
    }
  }
</script>

<svelte:head>
  <title>Right Now</title>
</svelte:head>

<section class="mx-auto max-w-3xl space-y-4 px-4 pb-24 pt-8">
  <div class="card space-y-3">
    <p class="text-sm uppercase tracking-[0.2em] text-warm-300">Right Now</p>
    <h1 class="text-3xl font-semibold text-stone-100">Start a Right Now session</h1>
    <p class="text-stone-300">Pick a mode and launch a live decision session.</p>
  </div>

  {#if errorMessage}
    <div class="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
      {errorMessage}
    </div>
  {/if}

  <div class="grid gap-3 sm:grid-cols-2">
    {#each modeOptions as option}
      <button
        type="button"
        class={modeCardClass(option.id)}
        disabled={isStarting}
        on:click={() => (selectedMode = option.id)}
      >
        <p class="font-medium text-stone-100">{option.label}</p>
        <p class="text-sm text-stone-400">{option.description}</p>
      </button>
    {/each}
  </div>

  <div class="card space-y-3">
    <button class="btn-primary w-full" type="button" disabled={isStarting} on:click={startRightNowSession}>
      {isStarting ? 'Starting session…' : 'Start session'}
    </button>
    {#if isStarting}
      <p class="text-sm text-stone-400">Creating your decision session…</p>
    {/if}
  </div>
</section>
