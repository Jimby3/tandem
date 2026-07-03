# Score Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a partner revise their score after both have submitted, using a slider in the ScoreInput component, without changing activity status.

**Architecture:** Extend `ScoreInput.svelte` with a local `editing` boolean that toggles a range slider when `bothSubmitted`. Widen the render condition in the activity detail page to include `ready` status. No backend changes — the POST endpoint already upserts.

**Tech Stack:** SvelteKit, Svelte 4, TypeScript, Tailwind CSS, Vitest

---

## Files

- Modify: `src/lib/components/ScoreInput.svelte` — add edit mode with slider
- Modify: `src/routes/(app)/activities/[id]/+page.svelte:256` — include `ready` status in ScoreInput render condition

---

### Task 1: Extend ScoreInput with edit mode slider

**Files:**
- Modify: `src/lib/components/ScoreInput.svelte`

- [ ] **Step 1: Replace the ScoreInput component with the updated version**

Replace the full contents of `src/lib/components/ScoreInput.svelte` with:

```svelte
<script lang="ts">
	import { createEventDispatcher } from 'svelte';

	const dispatch = createEventDispatcher<{
		change: { score: number };
		submit: { score: number };
	}>();

	export let value: number | null = null;
	export let disabled = false;
	export let showSubmit = true;
	export let bothSubmitted = false;
	export let myScore: number | null = null;
	export let partnerScore: number | null = null;

	const scores = Array.from({ length: 10 }, (_, index) => index + 1);

	let editing = false;
	let editValue: number = myScore ?? 5;

	$: if (myScore !== null && !editing) {
		editValue = myScore;
	}

	function buttonClass(score: number) {
		if (disabled) {
			return 'cursor-not-allowed border-stone-800 bg-stone-950 text-stone-500';
		}

		return value === score
			? 'border-warm-300 bg-warm-500 text-stone-950'
			: 'border-stone-700 bg-stone-900 text-stone-200 hover:border-warm-400 hover:text-warm-200';
	}

	function selectScore(score: number) {
		if (disabled) {
			return;
		}

		value = score;
		dispatch('change', { score });
	}

	function handleSubmit() {
		if (disabled || value === null) {
			return;
		}

		dispatch('submit', { score: value });
	}

	function startEditing() {
		editValue = myScore ?? 5;
		editing = true;
	}

	function cancelEditing() {
		editValue = myScore ?? 5;
		editing = false;
	}

	function saveEdit() {
		if (disabled) return;
		dispatch('submit', { score: editValue });
		editing = false;
	}
</script>

<section class="card space-y-4">
	<div class="space-y-1">
		<h3 class="text-lg font-semibold">Score (1-10)</h3>
		{#if bothSubmitted}
			<div class="flex items-center gap-3">
				<p class="text-sm text-stone-400">
					You: {myScore ?? '—'} · Partner: {partnerScore ?? '—'}
				</p>
				{#if !editing}
					<button
						class="text-xs text-stone-500 transition hover:text-stone-300"
						type="button"
						on:click={startEditing}
						{disabled}
					>
						Edit
					</button>
				{/if}
			</div>
		{:else if myScore !== null}
			<p class="text-sm text-stone-400">
				You scored {myScore}. Waiting for partner score.
			</p>
		{:else}
			<p class="text-sm text-stone-400">Scores stay hidden until both people vote.</p>
		{/if}
	</div>

	{#if bothSubmitted && editing}
		<div class="space-y-3">
			<div class="flex items-center gap-4">
				<input
					class="w-full accent-warm-400"
					type="range"
					min="1"
					max="10"
					step="1"
					bind:value={editValue}
					{disabled}
				/>
				<span class="w-6 text-center text-sm font-semibold text-stone-100">{editValue}</span>
			</div>
			<div class="flex items-center gap-3">
				<button
					class="btn-primary"
					type="button"
					on:click={saveEdit}
					{disabled}
				>
					{disabled ? 'Saving…' : 'Save'}
				</button>
				<button
					class="text-sm text-stone-400 transition hover:text-stone-200"
					type="button"
					on:click={cancelEditing}
					{disabled}
				>
					Cancel
				</button>
			</div>
		</div>
	{/if}

	{#if !bothSubmitted && myScore === null}
		<div class="grid grid-cols-5 gap-2 sm:grid-cols-10">
			{#each scores as score}
				<button
					type="button"
					class={`rounded-lg border px-3 py-2 text-sm transition ${buttonClass(score)}`}
					on:click={() => selectScore(score)}
					disabled={disabled}
				>
					{score}
				</button>
			{/each}
		</div>

		{#if showSubmit}
			<button class="btn-primary w-full sm:w-auto" type="button" on:click={handleSubmit} disabled={disabled || value === null}>
				Submit score
			</button>
		{/if}
	{/if}
</section>
```

- [ ] **Step 2: Commit**

```bash
git add src/lib/components/ScoreInput.svelte
git commit -m "feat: add score edit mode with slider to ScoreInput"
```

---

### Task 2: Show ScoreInput on ready activities

**Files:**
- Modify: `src/routes/(app)/activities/[id]/+page.svelte`

- [ ] **Step 1: Widen the ScoreInput render condition**

In `src/routes/(app)/activities/[id]/+page.svelte`, find this block (around line 256):

```svelte
		{#if activity.status === 'scoring'}
			<ScoreInput
				value={selectedScore}
				myScore={activity.my_score}
				partnerScore={activity.partner_score}
				{bothSubmitted}
				disabled={submittingScore}
				on:change={(event) => (selectedScore = event.detail.score)}
				on:submit={handleScore}
			/>
		{/if}
```

Replace it with:

```svelte
		{#if activity.status === 'scoring' || activity.status === 'ready'}
			<ScoreInput
				value={selectedScore}
				myScore={activity.my_score}
				partnerScore={activity.partner_score}
				{bothSubmitted}
				disabled={submittingScore}
				on:change={(event) => (selectedScore = event.detail.score)}
				on:submit={handleScore}
			/>
		{/if}
```

- [ ] **Step 2: Commit**

```bash
git add src/routes/(app)/activities/[id]/+page.svelte
git commit -m "feat: show ScoreInput on ready activities to allow score editing"
```

---

### Task 3: Manual verification

- [ ] **Step 1: Start the app**

```bash
./tandem.sh start
```

Open http://localhost:3000.

- [ ] **Step 2: Verify scoring flow (no regression)**

Navigate to an activity in `scoring` status. Confirm:
- Number grid (1–10) is shown
- Selecting a number and clicking "Submit score" works
- After one partner submits, "You scored X. Waiting for partner score." is shown

- [ ] **Step 3: Verify edit flow**

Navigate to an activity in `ready` status (both partners have scored). Confirm:
- "You: X · Partner: Y" is shown with an "Edit" link next to it
- Clicking "Edit" reveals a range slider pre-set to your current score
- Dragging the slider updates the number shown beside it
- Clicking "Save" POSTs the new score and the display updates ("You: [new] · Partner: Y")
- Clicking "Cancel" dismisses the slider with no change
- The activity remains in `ready` status after saving
