# Phase 04: Auto-Completion & Lifecycle - Research

**Researched:** 2026-04-03  
**Domain:** Scheduling lifecycle completion (auto + manual), end-time derivation, downstream sync  
**Confidence:** MEDIUM-HIGH

## User Constraints

No `*-CONTEXT.md` exists for Phase 04, so there are no locked/discretion/deferred constraints to copy verbatim.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| SCHED-08 | Activity auto-completes when scheduled time passes | Cron + lifecycle transition touchpoints, idempotency and notification hardening plan |
| SCHED-09 | If activity has duration estimate, end time is auto-calculated | Proposal-time end-time derivation validation and fallback behavior plan |
</phase_requirements>

## Project Constraints (from copilot-instructions.md)

- Keep existing stack: Node/Express + React/Redux + PostgreSQL + Socket.io.
- Preserve layered backend architecture (routes → controllers → services → DB).
- Follow existing naming/style conventions and JS module patterns.
- Stay within self-hosted, two-user Tandem scope.
- Keep GSD workflow discipline for implementation phases.

## Summary

Phase 4 is partially implemented in backend service code: schedule proposals already compute `end_time` from `duration_minutes` with a 1-hour fallback, and a server cron (`setInterval`, 60s) calls `autoCompleteSchedules()` to transition `scheduled_activities` and `activities` to `Done` after `end_time + 15 minutes` grace. Calendar sync on completion is also present (`updateCalendarEvent(..., { summary: "${title} - Done" })`).

The main gaps are lifecycle robustness and product contract coverage: there is no explicit manual “mark done” API for schedules, no persistent notification creation for auto-completion, cron only emits aggregate socket events (`schedulesAutoCompleted`) with no per-activity payload, and frontend currently does not subscribe to these auto-complete/expiry events. There is also a likely API mismatch (`scheduleSlice.fetchSchedules` hits `GET /schedule`, but backend only exposes `/schedule/upcoming`, `/pending`, `/sent-pending`, `/next`).

**Primary recommendation:** Keep `scheduleService` as the lifecycle orchestrator, then implement Phase 4 in focused chunks: (1) lifecycle contract + manual done endpoint, (2) idempotent completion transaction + per-activity events/notifications, (3) frontend socket/state reconciliation + regression tests.

## Problem Framing and Scope for Phase 4

### In Scope
- Auto-complete confirmed schedules when scheduled end time passes plus grace period (SCHED-08).
- Ensure `end_time` is consistently derived from `duration_minutes` (or default fallback) (SCHED-09).
- Add lifecycle behavior parity between auto-done and manual done flows (roadmap success criterion includes manual done after start time).
- Keep partner state synchronized across DB state, socket updates, and calendar event updates.

### Out of Scope (for this phase)
- Push notification infrastructure (Phase 5).
- Advanced conflict heuristics or partner-calendar conflict checks (Phase 3+future).
- Broad scheduling UX redesign.

## Existing Architecture Touchpoints

### Backend
- **Cron job trigger:** `backend/src/app.js`
  - 60s interval calls `autoCompleteSchedules()`.
  - Emits `io.emit('schedulesAutoCompleted', { count })`.
  - Separate 60s interval expires pending proposals via `expireOldProposals()`.
- **Lifecycle orchestration:** `backend/src/services/scheduleService.js`
  - `proposeSchedule()` computes `end_time` from activity duration (default 60 min).
  - `confirmSchedule()` sets activity status `Scheduled`.
  - `autoCompleteSchedules()` marks schedule/activity `Done`, inserts `completion_log`, updates Google event summary.
  - `expireOldProposals()` transitions stale pending proposals to `Cancelled` + resets activity to `ReadyForSchedule`.
- **HTTP contract layer:** `backend/src/controllers/scheduleController.js`, `backend/src/routes/schedule.js`
  - Propose/confirm/decline/cancel routes exist.
  - No dedicated manual done route currently.

### Database
- **`scheduled_activities`** (`005_create_scheduled_activities.sql`)
  - `proposed_time`, `end_time`, status enum (`Pending|Confirmed|Done|Cancelled`).
- **`activities`** (`002_create_activities.sql`)
  - Status enum includes `Scheduled`, `Done`.
- **`completion_log`** (`008_create_completion_log.sql`)
  - Stores activity completion history rows.
- **Calendar sync identity**
  - `017_add_partner_calendar_event_id.sql` adds per-partner event IDs for update/delete.

### Calendar/Partner Sync Services
- `backend/src/services/calendarService.js`
  - `createCalendarEvent`, `deleteCalendarEvent`, `updateCalendarEvent`, `checkConflicts`.
  - User timezone fetched from DB (`users.timezone`, migration 018).

### Frontend
- **Scheduling state:** `frontend/src/store/slices/scheduleSlice.js`
  - Handles proposed/confirmed/cancelled/declined socket reducers.
  - Missing handlers for `schedulesAutoCompleted` / `proposalsExpired`.
  - `fetchSchedules` calls `/schedule` (route not present on backend).
- **Countdown:** `frontend/src/components/Scheduling/CountdownWidget.jsx`
  - Loads next confirmed schedule from `/schedule/next`.
  - Expired countdown currently becomes empty state only after timer runs out; relies on backend refresh/socket for lifecycle consistency.
- **Requests/manual actions:** `frontend/src/pages/RequestsPage.jsx`
  - Confirm/decline pending proposals; no manual “Done” action for confirmed schedules.
- **Realtime wiring:** `frontend/src/hooks/useSocket.js`
  - Listens for schedule propose/confirm/cancel/decline events only.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Node.js | 24.14.1 (env) | Runtime for backend/frontend scripts | Installed and compatible with project `>=22` |
| Express | 4.19.2 (project), 5.2.1 latest | API routes/controllers | Existing backend framework |
| PostgreSQL + `pg` | `pg` 8.13.3 (project), 8.20.0 latest | Scheduling lifecycle persistence | Existing DB layer and transactional pattern |
| Socket.io | 4.8.1 (project), 4.8.3 latest | Real-time partner lifecycle updates | Existing sync channel |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| googleapis | 171.4.0 | Calendar event mutation during lifecycle transitions | Confirm/cancel/complete schedule sync |
| Jest | 29.7.0 | Backend service/controller lifecycle tests | Auto-complete, manual-done, idempotency tests |
| Vitest + RTL | 3.0.5 / 16.3.2 | Frontend state and UI lifecycle contract tests | Socket event handling, countdown/requests behavior |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| In-process `setInterval` only | External queue/worker (e.g., BullMQ) | Better reliability, but unnecessary phase scope increase |
| Hardcoded grace period in service | Config/env-driven grace period | More flexibility; slight config complexity |

## Risks and Edge Cases

### 1) Timezone and timestamp semantics
- DB uses `TIMESTAMP` (without explicit timezone type in migrations), while comparisons use `NOW()`.
- Inputs are mostly ISO strings from frontend (`toISOString()`), but mixed local parsing can cause subtle drift if non-ISO inputs slip in.
- **Risk:** off-by-timezone completion windows.
- **Mitigation:** enforce UTC-only parsing and ISO validation at controller boundary; include timezone test cases.

### 2) Grace period logic hardcoded
- `GRACE_PERIOD_MINUTES = 15` is embedded in `autoCompleteSchedules()`.
- **Risk:** hidden policy, hard to tune/test, potential mismatch with product expectations.
- **Mitigation:** centralize in config/env and expose in tests.

### 3) Idempotency and concurrent workers
- `autoCompleteSchedules()` selects due rows then updates; if multiple app instances run cron, duplicate `completion_log` inserts are possible.
- No completion uniqueness constraint (`completion_log` allows repeated entries).
- **Risk:** duplicate completion records, repeated calendar updates, repeated client notices.
- **Mitigation:** transactional row locking (`FOR UPDATE SKIP LOCKED`) and/or uniqueness guard (e.g., unique index by schedule/activity+time semantics).

### 4) Partner sync/event granularity
- Cron emits aggregate count events only, not activity IDs.
- Frontend does not consume `schedulesAutoCompleted` or `proposalsExpired`.
- **Risk:** stale UI until full refresh; partner unaware which activity completed.
- **Mitigation:** emit per-schedule payloads (IDs + statuses) and wire reducers.

### 5) Manual done flow gap
- No API route to mark a confirmed schedule done after start time.
- **Risk:** roadmap criterion unmet; users cannot complete early/late manually.
- **Mitigation:** add explicit service/controller/route with shared completion logic.

### 6) Notification trigger gap
- Auto-completion currently updates DB/calendar but does not create persisted notifications (`notificationService`) and does not emit per-user notification records.
- **Risk:** SCHED-08 partner-awareness intent partially unmet (especially without active socket session).
- **Mitigation:** create notifications in completion flow now; push delivery remains Phase 5.

## Recommended Implementation Approach (Plan Chunks)

### Chunk A — Normalize lifecycle contract and shared completion path
1. Introduce a shared internal helper in `scheduleService` (e.g., `completeSchedule({ scheduleId, completedBy, mode })`) used by both auto and manual flows.
2. Add manual done endpoint:
   - `PATCH /schedule/:scheduleId/done`
   - Preconditions: schedule `Confirmed`; current time >= `proposed_time`; caller authorized.
3. Keep completion side effects unified:
   - schedule/activity status to `Done`
   - completion_log insert
   - calendar summary update.

### Chunk B — Idempotency and cron safety
1. Make auto-complete query lock rows (`FOR UPDATE SKIP LOCKED`) or equivalent pattern.
2. Prevent duplicate completion log writes (constraint or existence check in transaction).
3. Move grace period to configuration (`config.schedule.graceMinutes`, default 15).
4. Ensure repeated calls are no-op for already `Done` schedules.

### Chunk C — Partner sync + notifications
1. Emit per-entity socket events from completion/expiry paths (not count-only).
2. Wire frontend `useSocket` + `scheduleSlice` reducers for:
   - schedule auto-completed
   - proposal expired.
3. Create notification rows via `notificationService` for both users when auto/manual done occurs.

### Chunk D — API contract cleanup and UX consistency
1. Fix schedule list endpoint mismatch (`GET /schedule` usage) by either:
   - adding route alias on backend, or
   - switching thunk to existing `/schedule/upcoming`.
2. Ensure countdown widget and Requests page re-fetch or react to completion events.
3. Keep status naming consistent (`Done`, `Confirmed`, etc.) across reducers/components.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Real-time event bus | Custom polling lifecycle sync | Existing Socket.io events + reducers | Already integrated, lower complexity |
| Calendar sync client | Manual HTTP calls to Google APIs | Existing `calendarService.js` wrappers | Centralizes token refresh/timezone handling |
| Notification persistence | Ad-hoc in-memory toasts only | Existing `notifications` table + `notificationService` | Durable audit/fallback for offline users |

## Verification/Testing Strategy

### Backend tests (Jest)
- Service tests for `scheduleService`:
  - auto-complete respects `end_time + grace`.
  - falls back to `proposed_time` when `end_time` null.
  - manual done blocked before start time; allowed after.
  - idempotent repeated completion calls (single completion_log effect).
  - calendar update failure is non-blocking but state persists.
- Route tests:
  - `PATCH /schedule/:id/done` auth/validation/status transitions.

### Frontend tests (Vitest/RTL)
- `scheduleSlice` reducer tests for new socket lifecycle events.
- `useSocket` integration tests for auto-complete event handling.
- Requests/Countdown behavior:
  - confirmed activity disappears/moves after done event.
  - countdown empty-state transition after completion event.

### Regression checks
- Existing schedule propose/confirm/decline/cancel flows still pass.
- Calendar lifecycle tests in `backend/tests/schedule.test.js` remain green.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| node | backend/frontend runtime | ✓ | v24.14.1 | — |
| npm | scripts/tests/package resolution | ✓ | 11.11.0 | — |
| docker | local postgres orchestration | ✓ | 29.3.1 | run local postgres directly |
| psql | DB verification/manual checks | ✓ | 14.22 | use app-level DB checks if absent |
| python3 | local helper scripting | ✓ | 3.10.12 | bash-only commands |

Step 2.6 status: **Completed** (external dependencies identified and probed).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Backend: Jest 29.7.0 + Supertest, Frontend: Vitest 3.0.5 + React Testing Library |
| Config file | Backend: `backend/package.json` (`jest` block), Frontend: `frontend/vitest.config.js` + package script |
| Quick run command | `cd backend && npm test -- schedule.test.js && cd ../frontend && npm test -- src/tests/store/scheduleSlice.test.js` |
| Full suite command | `cd backend && npm test && cd ../frontend && npm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SCHED-08 | Confirmed schedules auto-complete after due + grace | backend service/unit + integration | `cd backend && npm test -- schedule.test.js` | ⚠️ Partial (auto path exists; idempotency/per-event gaps) |
| SCHED-09 | End time derives from duration, with fallback | backend service/unit | `cd backend && npm test -- schedule.test.js` | ✅ Partial coverage exists; add boundary cases |

### Sampling Rate
- **Per task commit:** lifecycle-focused subset (`backend schedule tests` + relevant frontend slice tests)
- **Per wave merge:** full backend + frontend suites
- **Phase gate:** full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] Add backend tests for new manual done endpoint behavior (before/after start boundary).
- [ ] Add backend idempotency/concurrency test for auto-complete duplicate prevention.
- [ ] Add frontend socket-driven auto-complete state transition tests.
- [ ] Add API contract test for schedule list endpoint alignment (`/schedule` vs `/schedule/upcoming`).

## Sources

### Primary (HIGH confidence)
- Local codebase:
  - `backend/src/app.js`
  - `backend/src/services/scheduleService.js`
  - `backend/src/controllers/scheduleController.js`
  - `backend/src/routes/schedule.js`
  - `backend/src/services/calendarService.js`
  - `backend/src/services/notificationService.js`
  - `backend/src/db/migrations/002_create_activities.sql`
  - `backend/src/db/migrations/005_create_scheduled_activities.sql`
  - `backend/src/db/migrations/008_create_completion_log.sql`
  - `backend/src/db/migrations/017_add_partner_calendar_event_id.sql`
  - `frontend/src/hooks/useSocket.js`
  - `frontend/src/store/slices/scheduleSlice.js`
  - `frontend/src/components/Scheduling/CountdownWidget.jsx`
  - `frontend/src/pages/RequestsPage.jsx`

### Secondary (MEDIUM confidence)
- npm registry metadata (queried locally):
  - `googleapis` 171.4.0 (2026-02-05)
  - `express` 5.2.1 (2025-12-01)
  - `pg` 8.20.0 (2026-03-04)
  - `socket.io` 4.8.3 (2025-12-23)
  - `@reduxjs/toolkit` 2.11.2 (2025-12-14)

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** (verified against repo + npm registry).
- Architecture touchpoints: **HIGH** (direct code inspection).
- Risks/edge cases: **MEDIUM-HIGH** (code-evident issues; concurrency behavior needs implementation-time validation).

**Research date:** 2026-04-03  
**Valid until:** 2026-05-03
