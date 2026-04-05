---
phase: 02-core-scheduling-countdown
verified: 2026-04-03T17:04:58Z
status: human_needed
score: 7/7 must-haves verified
re_verification:
  previous_status: gaps_found
  previous_score: 4/7
  gaps_closed:
    - "When both partners accept, activity moves to \"Scheduled\" status"
    - "Home page displays countdown timer showing next scheduled activity and time remaining"
    - "Schedule proposal expires automatically when proposed time passes without acceptance"
    - "If no scheduled activities, countdown shows friendly empty state"
  gaps_remaining: []
  regressions: []
human_verification:
  - test: "Cross-device real-time schedule sync"
    expected: "Proposal/confirm/decline/cancel/expiry updates partner UI instantly without refresh"
    why_human: "Requires two authenticated live clients and runtime socket observation"
  - test: "End-to-end reschedule UX"
    expected: "User can propose a new time for an activity and partner receives/handles it correctly"
    why_human: "Behavior depends on interactive UI flow and product intent beyond static code checks"
---

# Phase 2: Core Scheduling & Countdown Verification Report

**Phase Goal:** Users can propose, accept, and manage schedules with visual countdown to next activity  
**Verified:** 2026-04-03T17:04:58Z  
**Status:** human_needed  
**Re-verification:** Yes — after gap closure

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | User can propose a schedule for an activity with specific date/time | ✓ VERIFIED | `ScheduleProposal` date/time form submits `proposed_time` (`frontend/src/components/Scheduling/ScheduleProposal.jsx:40-45`), backend `POST /schedule` route/controller/service wired (`backend/src/routes/schedule.js:19-21`, `backend/src/controllers/scheduleController.js:15-24`, `backend/src/services/scheduleService.js:41-89`). |
| 2 | Partner receives immediate notification of the schedule proposal | ✓ VERIFIED | Proposal emits `scheduleProposed` (`backend/src/controllers/scheduleController.js:20-22`), handled in socket hook with notification (`frontend/src/hooks/useSocket.js:72-80`). |
| 3 | Partner can accept or decline the proposed schedule from the Requests tab | ✓ VERIFIED | Requests tab Confirm/Decline buttons dispatch `respondToSchedule` (`frontend/src/pages/RequestsPage.jsx:193-204`, `:59-75`), thunk routes confirm/decline endpoints (`frontend/src/store/slices/scheduleSlice.js:22-26`), backend decline endpoint exists (`backend/src/routes/schedule.js:25-27`). |
| 4 | When both partners accept, activity moves to "Scheduled" status | ✓ VERIFIED | `proposeSchedule()` no longer updates activity status; `confirmSchedule()` updates activity to `Scheduled` after confirmation (`backend/src/services/scheduleService.js:146-152`). |
| 5 | Either partner can cancel a scheduled activity (returns to "Ready to Schedule") | ✓ VERIFIED | Cancel service marks schedule `Cancelled` and restores activity to `ReadyForSchedule` (`backend/src/services/scheduleService.js:299-314`), wired via controller/route (`backend/src/controllers/scheduleController.js:72-81`, `backend/src/routes/schedule.js:28-29`). |
| 6 | Home page displays countdown timer showing time remaining until next scheduled activity | ✓ VERIFIED | Countdown mounted on home (`frontend/src/pages/WeViewPage.jsx:84-86`), fetches `/schedule/next` and uses `proposed_time` fallback (`frontend/src/components/Scheduling/CountdownWidget.jsx:25-33`), updates every second (`:35-43`). |
| 7 | Schedule proposal expires automatically when proposed time passes without acceptance | ✓ VERIFIED | `expireOldProposals()` implemented (`backend/src/services/scheduleService.js:554-592`) and cron-wired in app (`backend/src/app.js:103-115`). |

**Score:** 7/7 truths verified

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `backend/src/services/scheduleService.js` | Correct status transitions + expiration + scoped next schedule | ✓ VERIFIED | Confirm path sets activity Scheduled; expiration exists; `getNextUpcoming(userId)` scopes by visibility. |
| `backend/src/controllers/scheduleController.js` | `next_` scoped to requester | ✓ VERIFIED | `next_` calls `getNextUpcoming(req.user.id)` (`:124-127`). |
| `backend/src/app.js` | Expiration cron + socket broadcast | ✓ VERIFIED | Cron calls `expireOldProposals()` and emits `proposalsExpired` (`:105-111`). |
| `frontend/src/store/slices/scheduleSlice.js` | Decline path wired + next state + socket decline reducer | ✓ VERIFIED | Decline routed to `/decline`, `next` state present, `socketDeclined` reducer implemented. |
| `frontend/src/hooks/useSocket.js` | Schedule declined socket handling | ✓ VERIFIED | `scheduleDeclined` listener dispatches `socketDeclined` and notification (`:102-110`). |
| `frontend/src/components/Scheduling/CountdownWidget.jsx` | Countdown works with API contract + friendly empty state | ✓ VERIFIED | Uses `proposed_time` fallback and renders empty-state copy when no upcoming/countdown (`:47-53`). |

### Key Link Verification

| From | To | Via | Status | Details |
| --- | --- | --- | --- | --- |
| `respondToSchedule` thunk | `PATCH /schedule/:id/decline` | endpoint selection | WIRED | `status !== 'confirmed'` path maps to `/decline` (`frontend/src/store/slices/scheduleSlice.js:24`). |
| `scheduleController.next_` | `scheduleService.getNextUpcoming(userId)` | direct service call | WIRED | User-scoped call present (`backend/src/controllers/scheduleController.js:126`). |
| `CountdownWidget` | `GET /schedule/next` response time field | `upcoming.proposed_time ?? upcoming.scheduled_at` | WIRED | Countdown now initializes from actual API field. |
| App cron | `expireOldProposals()` | `setInterval` | WIRED | Expiration runs every 60s and emits socket event. |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| --- | --- | --- | --- | --- |
| `CountdownWidget.jsx` | `upcoming` | `api.get('/schedule/next')` | Yes (`getNextUpcoming` DB query in `scheduleService`) | ✓ FLOWING |
| `CountdownWidget.jsx` | `countdown` | `getCountdown(upcoming.proposed_time \|\| upcoming.scheduled_at)` | Yes (driven by fetched timestamp) | ✓ FLOWING |
| `scheduleService.expireOldProposals` | `due` proposals | DB query `status='Pending' AND proposed_time <= NOW()` | Yes (updates schedule + activity rows) | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Frontend build with updated countdown/schedule code | `cd frontend && npm run build` | Build succeeded (`vite build` complete) | ✓ PASS |
| Backend schedule service exports updated functions | `cd backend && node -e "import('./src/services/scheduleService.js')..."` | `function function function` for `expireOldProposals/getNextUpcoming/confirmSchedule` | ✓ PASS |

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| --- | --- | --- | --- | --- |
| SCHED-01 | 02-01-PLAN.md | Propose schedule with date/time | ✓ SATISFIED | Proposal UI + POST route/controller/service path implemented. |
| SCHED-02 | 02-01-PLAN.md | Immediate partner notification | ✓ SATISFIED | `scheduleProposed` emitted and consumed in `useSocket`. |
| SCHED-03 | 02-01-PLAN.md | Partner can accept/decline | ✓ SATISFIED | Requests actions wired to confirm/decline endpoints. |
| SCHED-04 | 02-01-PLAN.md | Moves to Scheduled on acceptance | ✓ SATISFIED | Activity status update moved to `confirmSchedule()`. |
| SCHED-05 | 02-01-PLAN.md | Either partner can cancel | ✓ SATISFIED | Cancel service/controller/route present; resets activity status. |
| SCHED-06 | 02-01-PLAN.md | Proposal auto-expires | ✓ SATISFIED | `expireOldProposals()` + cron wiring in `app.js`. |
| SCHED-07 | 02-01-PLAN.md | Reschedule capability | ? NEEDS HUMAN | Static code supports new proposals; UX behavior needs live flow validation. |
| COUNT-01 | 02-01-PLAN.md | Home shows countdown | ✓ SATISFIED | Countdown widget mounted and fetching next schedule. |
| COUNT-02 | 02-01-PLAN.md | Shows title + time remaining | ✓ SATISFIED | Renders activity title and d/h/m/s values. |
| COUNT-03 | 02-01-PLAN.md | Real-time updates | ✓ SATISFIED | `setInterval(update, 1000)` updates countdown each second. |
| COUNT-04 | 02-01-PLAN.md | Friendly empty state | ✓ SATISFIED | Explicit empty-state message when no upcoming schedule. |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| --- | --- | --- | --- | --- |
| `frontend/src/pages/RequestsPage.jsx` | 70 | Decline action passes status `'cancelled'` to `respondToSchedule` | ℹ️ Info | Works due thunk mapping, but naming is semantically confusing. |
| `backend/src/app.js` / `frontend/src/hooks/useSocket.js` | 110 / n/a | `proposalsExpired` emitted but no frontend listener found | ⚠️ Warning | Expiration still runs server-side, but clients may not update instantly without refresh. |

### Human Verification Required

### 1. Cross-device real-time schedule sync
**Test:** Propose, confirm, decline, cancel, and let one proposal expire while partner is on Requests/Home.  
**Expected:** Partner UI updates immediately for each event without manual refresh.  
**Why human:** Requires two live authenticated clients and real-time observation.

### 2. End-to-end reschedule workflow
**Test:** Reschedule an activity by proposing a new time after prior proposal/confirmation states.  
**Expected:** Updated proposal flow is clear and preserves activity reference correctly.  
**Why human:** UX/state transitions are interactive and product-intent dependent.

### Gaps Summary

Previous blocker gaps are closed. Automated verification now confirms all 7/7 core phase truths. Remaining items are human-run UX/realtime validation checks, not code-blocking implementation gaps.

---

_Verified: 2026-04-03T17:04:58Z_  
_Verifier: the agent (gsd-verifier)_
