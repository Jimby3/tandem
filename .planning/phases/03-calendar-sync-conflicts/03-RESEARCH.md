# Phase 03: Calendar Sync & Conflicts - Research

**Researched:** 2026-04-03  
**Domain:** Tandem scheduling ↔ Google Calendar event lifecycle + conflict warnings  
**Confidence:** MEDIUM-HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Calendar events created immediately when schedule is confirmed (partner accepts)
- **D-02:** Events created in both partners' Google Calendars simultaneously
- **D-03:** Calendar events deleted immediately when schedule is cancelled
- **D-04:** Sync happens automatically without user intervention
- **D-05:** Calendar event title is just the activity title (minimal, clean)
- **D-06:** Calendar event description contains activity description/notes field
- **D-07:** Calendar events include location if the activity has one
- **D-08:** Event duration uses activity duration if set, otherwise defaults to 1 hour
- **D-09:** Event timezone uses explicit timezone format (from Phase 1 decision)
- **D-10:** System checks for conflicts when user proposes a schedule (before sending to partner)
- **D-11:** Conflicts presented as soft warning: "You have 2 events at this time. Continue?"
- **D-12:** Only proposer's calendar is checked for conflicts (their decision to manage)
- **D-13:** User can override conflicts and continue with proposal
- **D-14:** When activity marked "Done", calendar event title updated to "[Activity title] - Done"
- **D-15:** When activity archived, calendar events left unchanged (historical record)
- **D-16:** Google Calendar event IDs stored in database per activity/partner combination
- **D-17:** Event ID tracking enables proper updates and deletes

### the agent's Discretion
- Database schema for storing event IDs (per-partner or per-activity)
- Conflict detection time window (exact overlap vs buffer time)
- Error handling when calendar API calls fail
- Retry logic for failed sync operations
- Whether to show conflict event titles to user

### Deferred Ideas (OUT OF SCOPE)
- Checking partner's calendar for conflicts (requires reading their calendar, privacy concern)
- Automatic rescheduling suggestions based on free time
- Two-way sync (calendar changes reflected in Tandem) — too complex for v1
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CAL-03 | When schedule is confirmed, event is created in both partners' Google Calendars | Confirm-flow wiring points, dual-event persistence pattern, idempotency/retry guidance |
| CAL-04 | When schedule is cancelled, calendar event is deleted | Cancel-flow wiring + deletion semantics, not-found-safe deletes, sync status strategy |
| CAL-05 | Calendar event includes activity title, description, and location | Event payload contract (summary/description/location) and normalization rules |
| CAL-06 | System checks for calendar conflicts before confirming schedule (soft warning) | Proposal-time conflict contract, UX-safe soft warning behavior, API response shape fixes |
| CAL-08 | When activity is marked "Done", calendar event is updated or deleted | Auto-complete and manual done hooks, update semantics, failure boundaries |
</phase_requirements>

## Project Constraints (from copilot-instructions.md)

- Follow existing stack (Node/Express + React/Redux + PostgreSQL + Socket.io).
- Keep layered architecture (routes → controllers → services → DB).
- Use existing naming/style conventions (camelCase JS, service/controller patterns).
- Keep GSD workflow discipline for implementation phases.
- Do not recommend architecture that conflicts with existing self-hosted/two-user scope.

## Summary

Phase 03 is partially implemented already in `backend/src/services/scheduleService.js` + `calendarService.js`, including create/delete/update hooks and per-partner event IDs (`proposer_calendar_event_id`, `partner_calendar_event_id`). The core architecture is correct for locked decisions, but reliability and contract gaps remain: idempotency on confirm/cancel, conflict behavior for activities without duration, and frontend mismatch where conflicts are dropped by the Redux thunk.

Google Calendar API capabilities needed by this phase are supported by current `googleapis` usage (`events.insert/update/delete/list`). Official discovery metadata confirms event fields (`summary`, `description`, `location`, `start.dateTime/timeZone`, `end.dateTime/timeZone`) and conflict-window semantics with `timeMin/timeMax` as overlap bounds.

**Primary recommendation:** Keep scheduleService as orchestration point, add a small sync-state layer (attempts/last_error/status per side), enforce idempotent create/delete/update, and fix conflict response contract end-to-end before adding new UI polish.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| googleapis | 171.4.0 | Google Calendar v3 client | Already integrated; current npm latest (published 2026-02-05) |
| express | 4.19.2 (project-pinned; latest 5.2.1) | API routes/controllers | Existing backend framework and middleware patterns |
| pg | 8.13.3 (project-pinned; latest 8.20.0) | PostgreSQL persistence | Existing transaction + migration model |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| express-session | 1.19.0 | OAuth CSRF state session | Calendar OAuth connect/callback only |
| socket.io | 4.8.1 (project-pinned; latest 4.8.3) | Realtime schedule updates | Keep UI in sync after propose/confirm/cancel |
| jest + supertest | 29.7.0 / 7.0.0 | Backend behavioral tests | Service tests + route integration tests for CAL-03/04/06/08 |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Inline best-effort sync only | DB-backed retry queue/outbox | More complexity, but much higher reliability and observability |
| `events.update` for done marker | `events.patch` | Smaller payload updates; current code already written around full merge/update |

**Installation:**
```bash
npm install googleapis express pg express-session socket.io
```

## Architecture Patterns

### Recommended Project Structure
```text
backend/src/
├── services/
│   ├── scheduleService.js      # workflow orchestration (proposal/confirm/cancel/done)
│   └── calendarService.js      # Google API wrapper + token refresh + conflict query
├── controllers/
│   └── scheduleController.js   # HTTP contract + socket emit
└── db/migrations/              # schema for event IDs + sync status/retry fields
```

### Pattern 1: Transaction + External Side Effect Boundary
**What:** Keep schedule status transitions in DB transaction; perform calendar calls in controlled block; persist sync outcome.  
**When to use:** confirm/cancel/auto-complete flows.  
**Example:**
```javascript
// Source: backend/src/services/scheduleService.js
await client.query('BEGIN');
// update schedule/activity state
// attempt calendar sync per partner
// persist event IDs + sync state
await client.query('COMMIT');
```

### Pattern 2: Per-Partner Event Identity
**What:** Store one Google event ID per user calendar.  
**When to use:** all create/update/delete operations (CAL-03/04/08).  
**Example:**
```sql
-- Source: backend/src/db/migrations/017_add_partner_calendar_event_id.sql
ALTER TABLE scheduled_activities
  ADD COLUMN proposer_calendar_event_id VARCHAR(255),
  ADD COLUMN partner_calendar_event_id VARCHAR(255);
```

### Anti-Patterns to Avoid
- **Non-idempotent confirm:** `confirmSchedule` currently lacks “already confirmed” guard and can duplicate events.
- **Silent mismatch contracts:** frontend thunk returns only `schedule` and discards `conflicts`; warning UX becomes unreliable.
- **Conflict skip on null duration:** current proposal checks conflicts only when `duration_minutes` exists; violates default 1h behavior.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| OAuth refresh + API auth | Custom token lifecycle engine | Existing `CalendarToken` + `refreshAccessToken()` | Already handles encrypted storage + refresh semantics |
| Calendar overlap logic | Manual overlap SQL against local cache | Google `events.list(timeMin,timeMax,singleEvents=true)` | Source of truth is Google calendar, includes recurring expansion |
| Event schema protocol | Custom event JSON shape | Google Calendar Event fields (`summary/description/location/start/end`) | Avoids API incompatibility |

**Key insight:** keep Tandem as workflow authority, Google as calendar rendering authority.

## Common Pitfalls

### Pitfall 1: Duplicate Event Creation on Re-confirm
**What goes wrong:** Multiple confirms can create multiple events per user.  
**Why it happens:** no status precondition + no existing event-id guard.  
**How to avoid:** require `status='Pending'` before confirm; if event ID already present, skip create or reconcile by update.  
**Warning signs:** same schedule has multiple Google events near identical time/title.

### Pitfall 2: “Soft Warning” Never Reaches UI
**What goes wrong:** backend returns conflicts but UI never receives them consistently.  
**Why it happens:** `scheduleSlice.proposeSchedule` returns only `res.data.schedule`.  
**How to avoid:** preserve full payload `{schedule, conflicts}` through thunk + component.  
**Warning signs:** network response includes conflicts; no warning displayed.

### Pitfall 3: False Negative Conflict Checks
**What goes wrong:** no conflict check for activities without duration.  
**Why it happens:** current logic only checks when `endTime` exists from duration.  
**How to avoid:** always compute `endTime` with 1h default (locked D-08).  
**Warning signs:** proposals with no duration never show conflicts.

## Code Examples

### Google Event CRUD Contract
```javascript
// Source: Google Calendar discovery doc + backend/src/services/calendarService.js
await calendar.events.insert({
  calendarId: 'primary',
  requestBody: {
    summary: title,
    description,
    location,
    start: { dateTime: startIso, timeZone: userTimezone },
    end: { dateTime: endIso, timeZone: userTimezone }
  }
});
```

### Conflict Query Contract
```javascript
// Source: Google Calendar discovery doc (events.list params)
await calendar.events.list({
  calendarId: 'primary',
  timeMin: startIso,
  timeMax: endIso,
  singleEvents: true,
  orderBy: 'startTime'
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Single `calendar_event_id` | Dual partner IDs | Migration 017 | Enables reliable per-user delete/update |
| Hardcoded timezone | User timezone from DB | Phase 1 follow-up | Correct cross-timezone event rendering |
| No CSRF in OAuth | Session-backed CSRF state validation | Phase 1 follow-up | Safer connect flow |

**Deprecated/outdated:**
- `calendar_event_id` single-column model — replaced by proposer/partner event IDs.

## Open Questions

1. **Done behavior: update vs delete (CAL-08)**
   - What we know: locked D-14 says update title to done marker.
   - What's unclear: requirement text allows “updated or deleted”; plan should lock to update-only for v1 consistency.
   - Recommendation: implement update-only; no deletion on done.

2. **Retry scope**
   - What we know: current pattern is non-blocking best-effort and logs error.
   - What's unclear: acceptable retry window and max attempts.
   - Recommendation: add bounded retries (e.g., 3 attempts exponential backoff) + manual recovery marker.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | backend/frontend runtime | ✓ | v24.14.1 | — |
| npm | package + test scripts | ✓ | 11.11.0 | — |
| PostgreSQL client (`psql`) | DB ops/test verification | ✓ | 14.22 | — |
| Docker | local postgres orchestration | ✓ | 29.3.1 | run local postgres directly |
| Google OAuth env vars | real calendar integration tests | ✗ (in current shell) | — | mock/stub tests only |
| Session secret env | OAuth CSRF session hardening | ✗ (in current shell) | — | dev fallback exists but not production-safe |

**Missing dependencies with no fallback:**
- Real end-to-end Google Calendar verification requires valid Google OAuth credentials.

**Missing dependencies with fallback:**
- Calendar API tests can run with mocked `googleapis` client.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Jest 29.7.0 + Supertest 7.0.0 (backend), Vitest 3.0.5 (frontend) |
| Config file | backend `package.json` jest block; frontend `vitest` via package script |
| Quick run command | `cd backend && npm test -- schedule.test.js` |
| Full suite command | `cd backend && npm test && cd ../frontend && npm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CAL-03 | confirm creates both partner events + persists IDs | backend service + integration | `cd backend && npm test -- schedule.test.js` | ⚠️ partial (needs new cases) |
| CAL-04 | cancel deletes both events and handles missing IDs safely | backend service | `cd backend && npm test -- schedule.test.js` | ⚠️ partial |
| CAL-05 | payload contains title/description/location | backend unit (calendarService) | `cd backend && npm test -- calendar*.test.js` | ❌ Wave 0 |
| CAL-06 | conflict check returns soft-warning payload, non-blocking | backend+frontend contract tests | `cd backend && npm test -- schedule.test.js && cd ../frontend && npm test` | ⚠️ partial |
| CAL-08 | done transition updates both event titles | backend cron/service test | `cd backend && npm test -- schedule.test.js` | ⚠️ partial |

### Sampling Rate
- **Per task commit:** `cd backend && npm test -- schedule.test.js`
- **Per wave merge:** `cd backend && npm test && cd ../frontend && npm test`
- **Phase gate:** Full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `backend/tests/calendarService.test.js` — event payload, conflict query, delete/update behavior
- [ ] `backend/tests/schedule.calendar-sync.test.js` — confirm/cancel/done dual-calendar semantics + retries
- [ ] `frontend/src/tests/components/ScheduleProposal.test.jsx` — conflict warning rendering + override flow
- [ ] `frontend/src/tests/store/scheduleSlice.test.js` — preserve `{schedule, conflicts}` payload

## Sources

### Primary (HIGH confidence)
- Local codebase:
  - `backend/src/services/scheduleService.js`
  - `backend/src/services/calendarService.js`
  - `backend/src/db/migrations/005_create_scheduled_activities.sql`
  - `backend/src/db/migrations/017_add_partner_calendar_event_id.sql`
  - `frontend/src/components/Scheduling/ScheduleProposal.jsx`
  - `frontend/src/store/slices/scheduleSlice.js`
- Google Calendar API Discovery (official):
  - https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest

### Secondary (MEDIUM confidence)
- Google Calendar reference page:
  - https://developers.google.com/workspace/calendar/api/v3/reference/events/insert

### Tertiary (LOW confidence)
- None

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — validated against repo + npm registry versions/dates.
- Architecture: MEDIUM-HIGH — grounded in existing service/controller patterns, with a few forward recommendations (retry state).
- Pitfalls: HIGH — directly observed from current code paths and contracts.

**Research date:** 2026-04-03  
**Valid until:** 2026-05-03
