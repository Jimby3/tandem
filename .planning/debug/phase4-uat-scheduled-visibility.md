---
status: diagnosed
trigger: "Diagnose root cause for this Phase 4 UAT gap in /home/jimby/tandem.

Context:
- UAT file: /home/jimby/tandem/.planning/phases/04-auto-completion-lifecycle/04-UAT.md
- Phase: 04-auto-completion-lifecycle
- Gap truth: \"For a confirmed scheduled activity whose start time has not passed, marking it Done is rejected with a clear error and status remains unchanged.\"
- User report: \"i cannot edit a scheduled activity or even really see it except for the up next banner\"
- Severity: major
- Goal: find_root_cause_only"
created: 2026-04-03T14:10:57-06:00
updated: 2026-04-03T14:14:38-06:00
---

## Current Focus
hypothesis: Confirmed schedules are not wired into any frontend list/detail/edit flow; only countdown "next" endpoint is connected.
test: Verify whether frontend loads confirmed schedules (`/schedule/upcoming` or similar) and whether any UI calls `PATCH /schedule/:id/done` for manual completion.
expecting: No code path exists for viewing/editing confirmed schedules as schedule entities, and no "mark done" affordance exists.
next_action: Return root-cause diagnosis for find_root_cause_only goal.

## Symptoms
expected: For a confirmed scheduled activity whose start time has not passed, marking it Done is rejected with a clear error and status remains unchanged.
actual: User cannot edit a scheduled activity or really see it except for the up next banner.
errors: "i cannot edit a scheduled activity or even really see it except for the up next banner"
reproduction: Create/confirm a scheduled activity with future start time; attempt to find/edit it from normal activity list/detail flow.
started: Phase 4 UAT (current implementation).

## Eliminated

## Evidence

- timestamp: 2026-04-03T14:11:10-06:00
  checked: .planning/debug/knowledge-base.md
  found: Knowledge base file does not exist.
  implication: No prior known-pattern entry available; proceed with fresh hypothesis formation.

- timestamp: 2026-04-03T14:11:20-06:00
  checked: .planning/phases/04-auto-completion-lifecycle/04-UAT.md
  found: Two major UAT failures report no usable UI for scheduled tasks, specifically only up-next banner visibility and no ability to mark done/edit.
  implication: Problem likely in frontend visibility/edit affordances rather than solely done-validation logic.

- timestamp: 2026-04-03T14:13:05-06:00
  checked: frontend/src/pages/WeViewPage.jsx, frontend/src/components/Scheduling/CountdownWidget.jsx
  found: WeView renders CountdownWidget and ActivityList; CountdownWidget calls GET /schedule/next and shows only a single "Up Next" item.
  implication: Confirmed schedule visibility in main UI is reduced to the countdown banner unless another schedule list exists.

- timestamp: 2026-04-03T14:13:20-06:00
  checked: frontend/src/store/slices/scheduleSlice.js and all frontend references
  found: fetchSchedules thunk calls GET /schedule but is never dispatched anywhere; state.schedule.items is only consumed by CountdownWidget.
  implication: Confirmed schedule collection is effectively unused by UI; no navigable list/detail screen for confirmed schedules.

- timestamp: 2026-04-03T14:13:40-06:00
  checked: backend/src/routes/schedule.js and frontend usage
  found: Backend exposes GET /schedule/upcoming, GET /schedule/pending, GET /schedule/sent-pending, PATCH /schedule/:id/done; frontend only uses pending/sent-pending and next.
  implication: Frontend never requests upcoming confirmed schedules for display and never invokes manual done endpoint.

- timestamp: 2026-04-03T14:13:55-06:00
  checked: frontend grep for schedule done/manual completion wiring
  found: No frontend call to /schedule/:scheduleId/done and no schedule detail/edit component with done/cancel actions for confirmed schedules.
  implication: UAT cases for manual done behavior (allowed after start, blocked before start with clear error) are untestable from UI.

## Resolution
root_cause: 
root_cause: Frontend schedule lifecycle integration is incomplete—confirmed schedules are not exposed through a dedicated list/detail/action flow, and manual completion (`PATCH /schedule/:scheduleId/done`) is not wired at all. The only connected confirmed-schedule surface is the countdown "Up Next" banner (`GET /schedule/next`), which provides no edit/done affordances.
fix: 
verification: 
files_changed: []
