# Score Editing Design

**Date:** 2026-04-14  
**Feature:** Allow partners to revise their score after both have submitted

## Problem

Once both partners have scored an activity, the activity moves to `ready` status and the `ScoreInput` component is no longer rendered. There is no way to change your score after that point, even though the underlying API already supports it (upsert on conflict).

## Decisions

- Editing a score does **not** change the activity status — the activity stays `ready`
- Only your own score is editable; partner's score is always display-only
- The edit is silent: no confirmation dialog, no status change, just a save

## Design

### Backend

No changes. `POST /api/activities/[id]/score` already upserts (`INSERT ... ON CONFLICT DO UPDATE`), so re-submitting a score just updates it.

### `ScoreInput.svelte`

Add an `editing` boolean (local state, default `false`).

**When `bothSubmitted` and not editing:**
- Show "You: X · Partner: Y" as today
- Add an "Edit" button inline (small, ghost style)

**When `bothSubmitted` and editing:**
- Show a range slider (`<input type="range" min="1" max="10" step="1">`) pre-set to `myScore`
- Show the current numeric value next to the slider
- "Save" button (dispatches `submit` event with new score)
- "Cancel" link (sets `editing = false`, resets slider to original value)
- Slider and buttons disabled while save is in flight (caller passes `disabled` prop)

**When not `bothSubmitted`:** unchanged — number grid as today.

### `[id]/+page.svelte`

Change the render condition from:
```svelte
{#if activity.status === 'scoring'}
```
to:
```svelte
{#if activity.status === 'scoring' || activity.status === 'ready'}
```

No other page changes needed. The `handleScore` handler and `refreshActivity` call already work correctly for the edit case.

## What Does Not Change

- The number grid for first-time scoring (shown when `myScore === null`)
- The "waiting for partner" message (shown when `myScore !== null && !bothSubmitted`)
- Backend logic, DB schema, API routes
- Activity status transitions
