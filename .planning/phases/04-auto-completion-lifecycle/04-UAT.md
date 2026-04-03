---
status: diagnosed
phase: 04-auto-completion-lifecycle
source: 04-01-SUMMARY.md, 04-02-SUMMARY.md
started: 2026-04-03T13:40:30-06:00
updated: 2026-04-03T14:13:45-06:00
---

## Current Test

[testing complete]

## Tests

### 1. Cold Start Smoke Test
expected: Stop frontend/backend services, then start them from scratch. Backend starts cleanly with no startup errors, frontend loads, and core app data endpoint/home screen returns live data.
result: pass

### 2. Manual Done Allowed After Start
expected: For a confirmed scheduled activity whose start time has passed, marking it Done succeeds and both activity/schedule move to Done state.
result: issue
reported: "theres no ui for scheulded tasks i cant mark them done"
severity: major

### 3. Manual Done Blocked Before Start
expected: For a confirmed scheduled activity whose start time has not passed, marking it Done is rejected with a clear error and status remains unchanged.
result: issue
reported: "i cannot edit a scheduled activity or even really see it except for the up next banner"
severity: major

### 4. Auto-Completion After End+Grace
expected: A confirmed scheduled activity auto-completes only after end_time (or derived end_time from duration) plus grace window; it does not complete early.
result: skipped
reason: User requested to skip remaining tests.

### 5. Completion Notifications for Both Partners
expected: When auto/manual completion happens, both partners receive an in-app completion notification referencing the activity/schedule.
result: skipped
reason: User requested to skip remaining tests.

### 6. Realtime UI Reconciliation (Countdown + Requests)
expected: On completion/expiry socket events, countdown and pending/sent request views update immediately without page refresh, removing stale scheduled/proposal items.
result: skipped
reason: User requested to skip remaining tests.

## Summary

total: 6
passed: 1
issues: 2
pending: 0
skipped: 3
blocked: 0

## Gaps

- truth: "For a confirmed scheduled activity whose start time has passed, marking it Done succeeds and both activity/schedule move to Done state."
  status: failed
  reason: "User reported: theres no ui for scheulded tasks i cant mark them done"
  severity: major
  test: 2
  root_cause: "Frontend has no path to act on confirmed schedules: no list/detail view for scheduled items, no thunk calling PATCH /schedule/:scheduleId/done, and Up Next hides schedules once start time passes."
  artifacts:
    - path: "frontend/src/store/slices/scheduleSlice.js"
      issue: "No thunk/action for manual done endpoint; fetchSchedules exists but is not used by UI."
    - path: "frontend/src/pages/RequestsPage.jsx"
      issue: "Only pending proposal flows; no confirmed schedule actions."
    - path: "frontend/src/components/Scheduling/CountdownWidget.jsx"
      issue: "Uses future-only next schedule banner; no actionable done control."
    - path: "frontend/src/hooks/useSocket.js"
      issue: "No scheduleDone event listener for manual completion reconciliation."
  missing:
    - "Add frontend API action/thunk for PATCH /schedule/:scheduleId/done."
    - "Add user-visible confirmed schedule list/detail UI with Mark Done action."
    - "Wire scheduleDone socket handling to reconcile state immediately."
    - "Surface started confirmed schedules beyond the Up Next banner."
  debug_session: ".planning/debug/scheduled-ui-mark-done-gap.md"
- truth: "For a confirmed scheduled activity whose start time has not passed, marking it Done is rejected with a clear error and status remains unchanged."
  status: failed
  reason: "User reported: i cannot edit a scheduled activity or even really see it except for the up next banner"
  severity: major
  test: 3
  root_cause: "Confirmed schedule management workflow is missing in frontend: scheduled items are only exposed via /schedule/next in CountdownWidget, with no screen for viewing/editing confirmed schedules and no UX path to show before-start rejection from manual done."
  artifacts:
    - path: "frontend/src/pages/WeViewPage.jsx"
      issue: "Renders countdown/activity list but no confirmed schedule management section."
    - path: "frontend/src/components/Scheduling/CountdownWidget.jsx"
      issue: "Read-only next-item view; not a full schedule management surface."
    - path: "frontend/src/store/slices/scheduleSlice.js"
      issue: "fetchSchedules data model exists but is not surfaced in UI routes."
    - path: "frontend/src/pages/RequestsPage.jsx"
      issue: "No confirmed schedule detail/edit/done affordances."
  missing:
    - "Create confirmed schedules UI route/section showing upcoming and started confirmed schedules."
    - "Add edit/cancel/mark-done controls where product allows."
    - "Handle and display backend pre-start rejection for done attempts."
    - "Connect confirmed schedule list rendering to existing scheduleSlice data."
  debug_session: ".planning/debug/phase4-uat-scheduled-visibility.md"
