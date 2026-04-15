# Pending Request Editing — Design

**Date:** 2026-04-14

## Problem

After sending a schedule proposal, the proposer can only cancel it. There is no way to change the proposed time without cancelling and re-proposing from the activity detail page.

## Solution

Add inline editing to the outgoing `ScheduleProposalCard` on the Requests page. The user clicks "Edit", changes the datetime in-place, and saves — all without leaving the page.

## Architecture

No new API endpoints. The existing `POST /api/schedules` already handles updates via an UPSERT that overwrites the `proposed_time` on any pending schedule for the same activity.

## Components

### ScheduleProposalCard.svelte

Gains a local `editing: boolean` state (default `false`).

**Default state (unchanged):**
- Shows activity title, formatted proposed time, direction label, Pending badge
- Buttons: Cancel (outgoing only) / Accept + Decline (incoming only)

**Edit mode (outgoing only, `editing === true`):**
- Date/time label replaced by a `datetime-local` input pre-populated with the current `proposed_time` converted to local ISO format (`YYYY-MM-DDTHH:mm`)
- Buttons row: **Save changes** (btn-primary) + **Discard** (btn-ghost) + small "or cancel proposal" text link
- Input and buttons disabled while saving
- On "Save": dispatches `edit` event with `{ scheduleId: number, activityId: number, proposedTime: string }`
- On "Discard": sets `editing = false`, resets input to original value
- On "or cancel proposal": dispatches `cancel` event (same as today)

The card is stateless about network outcomes — it dispatches events and the parent manages fetches and loading state (same pattern as accept/decline/cancel).

### requests/+page.svelte

Adds one new handler:

```ts
function handleEdit(event: CustomEvent<{ scheduleId: number; activityId: number; proposedTime: string }>) {
  void runAction('/api/schedules', 'POST', {
    activity_id: event.detail.activityId,
    proposed_time: event.detail.proposedTime
  });
}
```

Wires `on:edit={handleEdit}` to the outgoing `ScheduleProposalCard` instances.

The existing `runAction` helper handles loading state, error display, and `invalidateAll()` on success — no changes needed.

## Data Flow

1. User clicks "Edit" on an outgoing card → `editing = true`, input pre-populated
2. User changes the time and clicks "Save changes"
3. Card dispatches `edit` event with `{ scheduleId, activityId, proposedTime }`
4. Requests page calls `POST /api/schedules` with `{ activity_id, proposed_time }`
5. Server UPSERTs the schedule, emits `scheduleProposed` socket event, sends push notification
6. `invalidateAll()` refreshes page data → card shows updated time, edit mode exits

## Error Handling

Uses the existing `actionError` display on the Requests page. If the save fails, the card stays in edit mode (the parent sets `actionInProgress = false` and shows the error; the card input remains editable).

## Out of Scope

- Editing incoming proposals (partner's proposals — only accept/decline makes sense)
- Editing accepted schedules (different flow, would require calendar re-sync)
