# Pending Request Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the proposer edit the date/time of a pending outgoing schedule proposal inline on the Requests page.

**Architecture:** No new API endpoints. `POST /api/schedules` already UPSERTs a pending schedule when re-proposed. The outgoing `ScheduleProposalCard` gains a local edit mode; the Requests page gains one new handler that calls the existing POST endpoint.

**Tech Stack:** Svelte 4, TypeScript, Vitest, existing `runAction` fetch helper

---

## File Map

| File | Change |
|------|--------|
| `src/lib/components/scheduleProposalCard.ts` | Add `formatProposedTimeForInput` |
| `src/lib/components/scheduleProposalCard.test.ts` | Add tests for `formatProposedTimeForInput` |
| `src/lib/components/ScheduleProposalCard.svelte` | Add edit mode UI and `edit` event |
| `src/routes/(app)/requests/+page.svelte` | Add `handleEdit`, wire `on:edit`, add `'POST'` to `runAction` method type |

---

### Task 1: Add `formatProposedTimeForInput` to scheduleProposalCard.ts

**Files:**
- Modify: `src/lib/components/scheduleProposalCard.ts`
- Modify: `src/lib/components/scheduleProposalCard.test.ts`

The datetime-local HTML input requires a value in `YYYY-MM-DDTHH:mm` format in the user's local timezone. This helper converts a `Date` to that format. It accepts an optional `timeZone` to make it testable.

- [ ] **Step 1: Write the failing tests**

Add to the bottom of `src/lib/components/scheduleProposalCard.test.ts`:

```ts
describe('formatProposedTimeForInput', () => {
	it('formats a date as YYYY-MM-DDTHH:mm in the given timezone', () => {
		const proposedTime = new Date('2026-06-15T14:30:00.000Z');
		expect(formatProposedTimeForInput(proposedTime, { timeZone: 'UTC' })).toBe('2026-06-15T14:30');
	});

	it('handles noon correctly', () => {
		const proposedTime = new Date('2026-01-01T12:00:00.000Z');
		expect(formatProposedTimeForInput(proposedTime, { timeZone: 'UTC' })).toBe('2026-01-01T12:00');
	});

	it('formats correctly in a non-UTC timezone', () => {
		const proposedTime = new Date('2026-06-15T14:30:00.000Z');
		// America/New_York is UTC-4 in summer
		expect(formatProposedTimeForInput(proposedTime, { timeZone: 'America/New_York' })).toBe('2026-06-15T10:30');
	});
});
```

Also add `formatProposedTimeForInput` to the import at the top of the test file:

```ts
import {
	formatProposedDate,
	formatProposedTimeForInput,
	getPendingStatusLabel,
	getProposalDirectionLabel
} from './scheduleProposalCard.js';
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npm test -- --reporter=verbose 2>&1 | grep -A3 'formatProposedTimeForInput'
```

Expected: FAIL — `formatProposedTimeForInput is not a function`

- [ ] **Step 3: Implement `formatProposedTimeForInput`**

Add to `src/lib/components/scheduleProposalCard.ts` (after the existing `formatProposedDate` function):

```ts
type ProposedTimeInputOptions = {
	timeZone?: string;
};

export function formatProposedTimeForInput(
	proposedTime: Date,
	{ timeZone }: ProposedTimeInputOptions = {}
): string {
	const opts: Intl.DateTimeFormatOptions = {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
		...(timeZone !== undefined ? { timeZone } : {})
	};
	const parts = new Intl.DateTimeFormat('en-US', opts).formatToParts(proposedTime);
	const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
	const hour = get('hour') === '24' ? '00' : get('hour');
	return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npm test -- --reporter=verbose 2>&1 | grep -A3 'formatProposedTimeForInput'
```

Expected: all three `formatProposedTimeForInput` tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/lib/components/scheduleProposalCard.ts src/lib/components/scheduleProposalCard.test.ts
git commit -m "feat: add formatProposedTimeForInput helper for datetime-local input"
```

---

### Task 2: Add edit mode to ScheduleProposalCard.svelte

**Files:**
- Modify: `src/lib/components/ScheduleProposalCard.svelte`

The card gains a local `editing` boolean. When `editing` is true and `isIncoming` is false, the date label is replaced by a `datetime-local` input pre-populated with the current time, and the button row shows Save / Discard / "or cancel proposal". Clicking Save dispatches an `edit` event and immediately exits edit mode; if the save fails, the page-level error is shown and the user can click Edit again.

- [ ] **Step 1: Rewrite ScheduleProposalCard.svelte**

Replace the entire file content with:

```svelte
<script lang="ts">
import { createEventDispatcher } from 'svelte';
import type { Schedule } from '$lib/types.js';
import {
	formatProposedDate,
	formatProposedTimeForInput,
	getPendingStatusLabel,
	getProposalDirectionLabel
} from './scheduleProposalCard.js';

type ScheduleWithActivityTitle = Schedule & { activity_title: string };

export let schedule: ScheduleWithActivityTitle;
export let isIncoming: boolean;
export let disabled = false;

const dispatch = createEventDispatcher<{
	accept: number;
	decline: number;
	cancel: number;
	edit: { scheduleId: number; activityId: number; proposedTime: string };
}>();

let editing = false;
let editTime = formatProposedTimeForInput(schedule.proposed_time);

$: directionLabel = getProposalDirectionLabel(isIncoming);
$: pendingStatusLabel = getPendingStatusLabel();
$: formattedProposedDate = formatProposedDate(schedule.proposed_time);
$: canSave = editTime.trim().length > 0 && !Number.isNaN(new Date(editTime).getTime());

function handleAccept() {
	dispatch('accept', schedule.id);
}

function handleDecline() {
	dispatch('decline', schedule.id);
}

function handleCancel() {
	dispatch('cancel', schedule.id);
}

function handleEdit() {
	editing = true;
}

function handleDiscard() {
	editing = false;
	editTime = formatProposedTimeForInput(schedule.proposed_time);
}

function handleSave() {
	if (!canSave) return;
	dispatch('edit', {
		scheduleId: schedule.id,
		activityId: schedule.activity_id,
		proposedTime: new Date(editTime).toISOString()
	});
	editing = false;
}
</script>

<div class="card space-y-4">
	<div class="flex items-start justify-between gap-3">
		<div class="space-y-1">
			<p class="text-sm uppercase tracking-[0.2em] text-warm-300">{directionLabel}</p>
			<h2 class="text-xl font-semibold text-stone-100">{schedule.activity_title}</h2>
			{#if !editing}
				<p class="text-sm text-stone-300">{formattedProposedDate}</p>
			{/if}
		</div>

		<span
			class="inline-flex rounded-full border border-warm-400/40 bg-warm-500/10 px-2.5 py-1 text-xs font-medium text-warm-200"
		>
			{pendingStatusLabel}
		</span>
	</div>

	{#if editing && !isIncoming}
		<div class="space-y-1">
			<label class="text-sm text-stone-300" for="edit-proposed-time-{schedule.id}">New date and time</label>
			<input
				id="edit-proposed-time-{schedule.id}"
				class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
				type="datetime-local"
				bind:value={editTime}
				{disabled}
			/>
		</div>
		<div class="flex flex-wrap items-center gap-3">
			<button class="btn-ghost" type="button" on:click={handleDiscard} {disabled}>Discard</button>
			<button class="btn-primary" type="button" on:click={handleSave} disabled={!canSave || disabled}>Save changes</button>
			<button
				class="text-sm text-stone-400 transition hover:text-stone-200"
				type="button"
				on:click={handleCancel}
				{disabled}
			>or cancel proposal</button>
		</div>
	{:else}
		<div class="flex flex-wrap gap-2">
			{#if isIncoming}
				<button class="btn-ghost" type="button" on:click={handleDecline} {disabled}>Decline</button>
				<button class="btn-primary" type="button" on:click={handleAccept} {disabled}>Accept</button>
			{:else}
				<button class="btn-ghost" type="button" on:click={handleCancel} {disabled}>Cancel</button>
				<button class="btn-ghost" type="button" on:click={handleEdit} {disabled}>Edit</button>
			{/if}
		</div>
	{/if}
</div>
```

- [ ] **Step 2: Run the full test suite to verify nothing broke**

```bash
npm test 2>&1 | tail -20
```

Expected: all existing tests pass, no new failures

- [ ] **Step 3: Commit**

```bash
git add src/lib/components/ScheduleProposalCard.svelte
git commit -m "feat: add inline edit mode to outgoing ScheduleProposalCard"
```

---

### Task 3: Wire handleEdit in the Requests page

**Files:**
- Modify: `src/routes/(app)/requests/+page.svelte`

Add `'POST'` to the `runAction` method union type, add `handleEdit`, and wire `on:edit` to the outgoing card loop.

- [ ] **Step 1: Update `runAction` signature and add `handleEdit`**

In `src/routes/(app)/requests/+page.svelte`, find this line in the `<script>` block:

```ts
async function runAction(url: string, method: 'PUT' | 'PATCH', body: Record<string, unknown>) {
```

Change it to:

```ts
async function runAction(url: string, method: 'POST' | 'PUT' | 'PATCH', body: Record<string, unknown>) {
```

Then add `handleEdit` after `handleCancel`:

```ts
function handleEdit(event: CustomEvent<{ scheduleId: number; activityId: number; proposedTime: string }>) {
	void runAction('/api/schedules', 'POST', {
		activity_id: event.detail.activityId,
		proposed_time: event.detail.proposedTime
	});
}
```

- [ ] **Step 2: Wire `on:edit` to the outgoing card**

Find this block in the template (inside `{#each data.outgoingSchedules as schedule (schedule.id)}`):

```svelte
<ScheduleProposalCard
	{schedule}
	isIncoming={false}
	disabled={actionInProgress}
	on:cancel={handleCancel}
/>
```

Change it to:

```svelte
<ScheduleProposalCard
	{schedule}
	isIncoming={false}
	disabled={actionInProgress}
	on:cancel={handleCancel}
	on:edit={handleEdit}
/>
```

- [ ] **Step 3: Run the full test suite**

```bash
npm test 2>&1 | tail -20
```

Expected: all tests pass

- [ ] **Step 4: Commit**

```bash
git add src/routes/(app)/requests/+page.svelte
git commit -m "feat: wire schedule proposal edit handler on Requests page"
```

---

## Manual Verification

After all tasks complete:

1. Start the app: `./tandem.sh start`
2. Open `http://localhost:3000/requests`
3. If there are no outgoing proposals, go to an activity in "ready" status, propose a schedule, then return to Requests
4. In "Sent proposals", the outgoing card should show **Cancel** and **Edit** buttons
5. Click **Edit** — the date/time label disappears, a datetime-local input appears pre-populated with the current proposed time, and buttons become **Discard** / **Save changes** / "or cancel proposal"
6. Change the time and click **Save changes** — the card should return to read mode showing the new time
7. Click **Edit** again, then **Discard** — the original time is restored
8. Click **Edit**, then "or cancel proposal" — the proposal is cancelled (card disappears)
9. Incoming proposals (partner's) should be unaffected — still show Accept/Decline only
