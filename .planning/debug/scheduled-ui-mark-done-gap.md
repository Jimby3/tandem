---
status: diagnosed
trigger: "Diagnose root cause for this Phase 4 UAT gap in /home/jimby/tandem. User report: theres no ui for scheulded tasks i cant mark them done"
created: 2026-04-03T00:00:00Z
updated: 2026-04-03T00:22:00Z
---

## Current Focus
hypothesis: Root cause confirmed: backend supports manual schedule completion, but frontend never surfaces confirmed schedules for action and has no done trigger path
test: Cross-check route/controller/service support vs frontend pages/store/hooks wiring
expecting: Server endpoint and logic exist; UI route/actions and socket reconciliation for manual done are missing
next_action: Return structured diagnosis with impacted files and missing pieces

## Symptoms
expected: For confirmed scheduled activity whose start time has passed, marking Done succeeds and activity/schedule move to Done
actual: "theres no ui for scheulded tasks i cant mark them done"
errors: none reported
reproduction: Create or have confirmed scheduled activity with start time passed; attempt to mark done from UI and cannot
started: UAT Phase 4

## Eliminated

- hypothesis: Backend is missing manual done support for schedules
  evidence: schedule router exposes PATCH /schedule/:scheduleId/done; controller done() calls markScheduleDone(); service enforces start-time gate and updates both schedule/activity to Done.
  timestamp: 2026-04-03T00:20:00Z

## Evidence

- timestamp: 2026-04-03T00:03:00Z
  checked: /home/jimby/tandem/.planning/phases/04-auto-completion-lifecycle/04-UAT.md
  found: UAT explicitly failed tests 2 and 3 with user reporting no scheduled task UI and inability to edit/see beyond up-next banner.
  implication: Problem likely in frontend discoverability/action surface, not necessarily backend logic.

- timestamp: 2026-04-03T00:04:00Z
  checked: /home/jimby/tandem/.planning/debug/knowledge-base.md
  found: Knowledge base file does not exist.
  implication: No prior known-pattern shortcut available; proceed with normal hypothesis testing.

- timestamp: 2026-04-03T00:08:00Z
  checked: broad grep and frontend tree listing
  found: Repository contains schedule slice/tests and scheduling components, but initial grep output was too broad due to many matches.
  implication: Need focused inspection of frontend/src and backend source files to establish exact missing UI/action wiring.

- timestamp: 2026-04-03T00:12:00Z
  checked: frontend routes and requests page
  found: App has routes for weview/history/tinder/remember/requests/settings only; Requests page handles pending schedule confirm/decline but no confirmed-schedule list or done action.
  implication: User report about lacking UI for scheduled tasks is consistent with missing surfaced destination/actions for confirmed schedules.

- timestamp: 2026-04-03T00:16:00Z
  checked: backend schedule route/controller/service
  found: Manual done backend path exists end-to-end (PATCH /schedule/:scheduleId/done), and markScheduleDone() requires status=Confirmed and now>=proposed_time, then marks both scheduled_activities and activities to Done.
  implication: UAT truth behavior is implemented on server; issue is not backend capability.

- timestamp: 2026-04-03T00:17:00Z
  checked: frontend schedule slice usage
  found: scheduleSlice defines fetchSchedules and state.items (confirmed schedules) but no component/page dispatches fetchSchedules; grep found only definition site.
  implication: Confirmed schedules are not loaded into UI state through the designed list path.

- timestamp: 2026-04-03T00:18:00Z
  checked: frontend schedule thunks and UI actions
  found: No thunk/API call exists for PATCH /schedule/:scheduleId/done; RequestsPage only confirms/declines pending proposals, ActivityDetail offers schedule/edit/delete only.
  implication: User has no action path to mark confirmed schedules done.

- timestamp: 2026-04-03T00:19:00Z
  checked: CountdownWidget + /schedule/next behavior
  found: Widget only shows single upcoming schedule from /schedule/next; getNextUpcoming() backend filters to proposed_time > NOW(); once start passes, widget loses item (countdown null / 404) even if still Confirmed.
  implication: After start time (the exact moment manual done becomes valid), the only visible schedule surface disappears.

- timestamp: 2026-04-03T00:20:30Z
  checked: socket wiring for completion
  found: Backend emits scheduleDone event on manual completion, but frontend useSocket listens for scheduleAutoCompleted/schedulesAutoCompleted only; no scheduleDone handler.
  implication: Even if manual completion were triggered elsewhere, frontend would not reconcile that event in real-time.

## Resolution
root_cause:
  Frontend implementation gap: confirmed schedules are not surfaced in a dedicated actionable UI and no manual-done action is wired, despite backend support. Specifically, there is no frontend thunk/call to PATCH /schedule/:id/done, no route/tab/component listing confirmed schedules for interaction, and the only schedule surface (Up Next countdown) intentionally drops schedules once start time passes (the exact condition required for manual done).
fix:
verification:
files_changed: []
