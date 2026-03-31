# Project Research Summary

**Project:** Tandem — Couple Activity Planning App
**Domain:** Scheduling, Calendar Integration, and Notification Systems
**Researched:** 2025-03-31
**Confidence:** HIGH

## Executive Summary

Tandem is transitioning from activity ideation and scoring to scheduling and calendar integration. This research focused on adding scheduling infrastructure (date/time proposals), Google Calendar sync, and notification systems to an existing Node.js/Express/PostgreSQL/Socket.io stack. The system is architected for exactly two users (a couple) running self-hosted, which creates unique patterns around real-time sync, privacy, and concurrent editing.

**The recommended approach:** Build on the existing 70% complete infrastructure rather than introducing new patterns. The calendar service, schedule workflow, and notification persistence are already implemented—they just need OAuth token storage, calendar sync triggers, and notification delivery mechanisms. Avoid over-engineering with message queues or complex notification systems; the two-user scale makes simple cron jobs and Socket.io sufficient. Critical success factors: timezone handling from day one (always UTC storage), OAuth token refresh logic (not just initial auth), and conflict detection at proposal AND acceptance time (not just proposal).

**Key risks and mitigation:** Timezone bugs are the #1 rewrite trigger in calendar systems—mitigate by storing all times as UTC in PostgreSQL `timestamptz` and capturing browser timezone explicitly at proposal time. OAuth token expiry without refresh will silently break calendar sync after 1 hour—mitigate by implementing refresh token flow before initial deployment. Notification delivery failures in PWAs are common (permission denied, app closed)—mitigate with in-app "Requests" tab as fallback and never blocking schedule acceptance on notification delivery. Race conditions in concurrent proposals (both partners proposing different activities at same time) require server-side validation at acceptance, not just proposal time.

## Key Findings

### Recommended Stack

The existing stack (Node.js 22, Express, PostgreSQL, React 18, Redux, Socket.io) is well-suited for the scheduling milestone. Additions needed are libraries, not architectural changes. **No new infrastructure required** (no Redis, no message queues, no separate notification service).

**Core technologies to add:**

- **date-fns 4.1.0** (date manipulation) — Lightweight (10KB), tree-shakeable, immutable API. Handles scheduling date math and timezone-aware formatting. Replaces deprecated Moment.js.
- **web-push 3.6.7** (PWA push notifications) — Self-hosted push notification delivery via Web Push Protocol. No Firebase/cloud dependency, matches privacy-first approach.
- **vite-plugin-pwa 1.2.0** (PWA capabilities) — Auto-generates service worker for offline support and notification permissions. Integrates with existing Vite 6.1.0.
- **node-cron 4.2.1** (background jobs) — Simple cron-style scheduler for auto-completion and batch notifications. No Redis required (unlike Bull/Agenda).
- **Jest 30.3.0** (backend tests, upgrade from 29.7.0) — Better ESM support for Node 22 `"type": "module"`, built-in fake timers for testing scheduling logic.
- **Vitest 4.1.2** (frontend tests, upgrade from 3.0.5) — Faster test execution, better React Testing Library integration for Vite 6.
- **@testing-library/react 16.3.2** (component tests) — Standard for testing React components. Replaces deprecated Enzyme.
- **happy-dom 20.8.9** (Vitest environment) — 4x faster than jsdom for unit tests, better ESM support.

**Critical note:** `googleapis@171.4.0` (Google Calendar API client) is already installed and current. No changes needed to the calendar integration library itself.

### Expected Features

Features researched from couples app patterns (Raft, Cozi) and calendar integration standards (Google Calendar, Apple Calendar).

**Must have (table stakes):**

- **Propose schedule with date/time** — Two-step proposal/acceptance flow respects partner autonomy (vs instant scheduling). Standard for couples apps.
- **Accept/decline proposal** — Prevents unilateral scheduling. Either partner can decline without blame.
- **View scheduled activities list** — Filter activities by status="scheduled", sort by date.
- **Cancel scheduled activity** — Plans change; either partner can cancel. Activity returns to "ready to schedule" (not deleted).
- **Add to personal calendar** — Google Calendar write access. Creates event when schedule confirmed, deletes on cancellation.
- **Immediate notification on proposal** — Time-sensitive actions need instant alerts (push or in-app).
- **Proposal expiration** — Proposals expire when proposed time passes without acceptance. Prevents stale data.
- **Auto-complete when scheduled time passes** — Reduces manual "mark as done" friction. Background job checks scheduled activities where end_time < now.

**Should have (competitive advantage):**

- **Conflict detection before proposal** — Query Google Calendar for conflicts in proposed time window. Shows respect for partner's time, prevents double-booking.
- **Auto-complete with duration** — If activity has duration estimate, calculate end_time = start_time + duration (more accurate than fixed end time).
- **Batch notifications for non-urgent items** — Reduces notification fatigue. Queue scoring requests and new ideas, send once daily.
- **Reschedule (not just cancel)** — New proposal with activity_id reference preserves context. Less friction than cancel + re-propose.
- **Sync activity completion back to calendar** — Update or delete calendar event when activity marked "Done".

**Defer (v2+):**

- **Read partner's calendar for conflicts** — Requires OAuth consent for both partners' calendars. Privacy concerns, complex UX. Wait for user demand.
- **Smart proposal suggestions** — Suggests free time slots based on both calendars. Complex scheduling algorithm, defer until basic scheduling is frictionless.
- **Recurring activity scheduling** — For weekly date nights, monthly traditions. Use RRULE format compatible with iCal/Google Calendar. Niche use case.
- **Multiple calendar integrations** — Apple Calendar, Outlook, etc. 80% use Google Calendar on Android. Focus there first.

**Anti-features (avoid):**

- **Always-on push notifications for everything** — Notification fatigue kills engagement. Batch non-urgent, immediate only for proposals/cancellations.
- **Automatic scheduling without proposal** — Removes autonomy, creates resentment. Require two-step approval.
- **Granular notification preferences per type** — Decision fatigue. Use simple two-level system: immediate vs batched.
- **In-app calendar view** — Reinventing Google Calendar. Deep link to calendar app instead.

### Architecture Approach

The existing architecture is **70% complete** for scheduling/calendar features. No restructuring needed—just extension of current services and addition of missing components.

**Major components:**

1. **calendarService.js** — OAuth2 flow and Google Calendar event CRUD already implemented. Needs: token persistence layer (database-backed).
2. **scheduleService.js** — Propose/confirm/cancel logic already complete. Needs: calendar sync triggers on confirm/cancel, conflict detection integration.
3. **notificationService.js** — Database persistence for notifications already exists. Needs: batch processing cron job (optional for v1), web-push delivery mechanism.
4. **OAuth token storage** — New component. Store access_token, refresh_token, token_expiry in `user_calendar_tokens` table. Implement automatic refresh.
5. **Calendar sync coordinator** — Extend scheduleService to call calendarService on state changes (confirmed → create event, cancelled → delete event).
6. **Conflict detector** — New endpoint `GET /schedule/:id/conflicts` checks Google Calendar for overlapping events. Soft warning (not blocking).
7. **Background jobs** — Auto-completion cron (already exists via `setInterval`, runs every 60s). Batch notification cron (optional, defer if not needed).

**Data flow pattern (schedule confirmation):**

```
User confirms schedule
  ↓
API: PATCH /schedule/:id/confirm
  ↓
scheduleService.confirmSchedule() {
  BEGIN TRANSACTION
    1. Update schedule status → 'Confirmed'
    2. Fetch calendar tokens for both users
    3. Create Google Calendar event (non-blocking, best-effort)
    4. Store calendar_event_id in database
    5. Create notifications for both users
  COMMIT
}
  ↓
Socket.io: broadcast 'scheduleConfirmed' event
  ↓
Frontend: Redux updates scheduleSlice, UI updates
```

**Key architectural patterns:**

- **Service-triggered side effects:** Calendar sync happens in service layer, within transaction, but failures don't block primary operation.
- **Optimistic Socket.io broadcasting:** Broadcast state changes immediately, clients refetch on reconnect for eventual consistency.
- **Database-backed notifications with real-time delivery:** Store in PostgreSQL (persistent), deliver via Socket.io (real-time), deduplicate by ID.
- **Cron jobs with idempotent operations:** Use `FOR UPDATE SKIP LOCKED` to prevent race conditions if multiple instances run.

**No over-engineering:** Avoid message queues (Bull/Agenda), avoid separate notification service, avoid microservices. Two-user scale doesn't justify complexity.

### Critical Pitfalls

Top 10 pitfalls from calendar/scheduling systems research, with prevention strategies:

1. **OAuth Token Expiry Without Refresh Flow** — Google Calendar tokens expire after 1 hour. Without refresh logic, calendar sync silently fails. **Prevention:** Implement automatic token refresh BEFORE initial deployment. Test by manually expiring tokens. Store refresh tokens securely (encrypted).

2. **Timezone Hell in Scheduling** — Multiple timezone layers (browser, server, database, calendar API) create desynchronization. **Prevention:** Always store times as UTC in PostgreSQL `timestamptz`. Capture browser timezone explicitly at proposal time. Use ISO 8601 with explicit timezone for calendar events.

3. **Race Conditions in Concurrent Schedule Proposals** — Both partners propose different activities at same time slot simultaneously. Both succeed, calendar shows double-booking. **Prevention:** Perform conflict detection at BOTH proposal AND acceptance time. Use database transactions with `FOR UPDATE SKIP LOCKED`.

4. **Notification Delivery Without Acknowledgment** — Push notification sent but never delivered (app closed, permission denied). Proposer thinks partner saw it. **Prevention:** Never rely solely on push. Always show pending proposals in-app ("Requests" tab). Add delivery tracking if possible.

5. **Calendar Write Without Conflict Detection** — User manually edits calendar event in Google Calendar. App doesn't detect external changes, shows stale data. **Prevention:** Poll calendar periodically (every 5-15 minutes) using Google Calendar's `syncToken` for incremental sync.

6. **Batch Notification Timing Conflicts with Immediacy** — User proposes schedule at 5:45 PM for 6:00 PM, but batch notification fires at 6:00 PM. No time to respond. **Prevention:** Separate immediate (proposals/cancellations) from batched (scoring requests) notifications. For proposals with near-term times (< 24 hours), always send immediate.

7. **Optimistic Sync Without Conflict Resolution** — Partner A schedules offline, Partner B schedules offline (different activities, same time). Both sync when online, both commit. **Prevention:** Server-side conflict validation for ALL schedule changes, even from sync queue. Reject and notify user if conflict detected.

8. **Auto-Completion Without Grace Period** — Activity auto-completes at scheduled time sharp. Partner proposes reschedule at 6:58 PM, but activity already "Done" at 7:00 PM. **Prevention:** Add 15-30 minute grace period after scheduled end time before auto-completing.

9. **Calendar Permission Scope Creep** — OAuth flow requests full calendar access (`.auth/calendar`). Privacy-conscious self-hosted users concerned about "Why does app need ALL my calendars?" **Prevention:** Request minimum scope (`calendar.events`). Let user select which calendar to sync to, store choice in settings.

10. **Notification Permission Prompt Too Early** — App prompts for notification permission on first load, before user understands why needed. User reflexively denies. Browser makes it very hard to re-enable. **Prevention:** Never prompt on first load. Wait until user performs action needing notifications (scheduling first activity). Show contextual explanation before prompt.

## Implications for Roadmap

Based on combined research, recommended phase structure leverages the existing 70% complete infrastructure and addresses pitfalls early.

### Phase 1: Calendar Integration Foundation

**Rationale:** OAuth token persistence is the dependency for all calendar operations. Must be correct from the start—timezone bugs and token refresh are the hardest things to fix retroactively.

**Delivers:**
- Users can connect Google Calendar via OAuth
- Tokens persist across sessions with automatic refresh
- Timezone handling correctly implemented (UTC storage)
- User can disconnect/reconnect calendar

**Addresses features:**
- Foundation for "Add to personal calendar" (write access established)
- Enables future conflict detection (read access established)

**Avoids pitfalls:**
- Pitfall #1: OAuth token expiry (refresh logic built in)
- Pitfall #2: Timezone hell (UTC storage from day one)
- Pitfall #9: Calendar permission scope creep (user selects calendar)

**Components:**
- Migration: `user_calendar_tokens` table
- Service: `tokenService.js` (CRUD for tokens)
- Route: `GET /calendar/auth/google`, `GET /calendar/callback`
- Controller: `calendarController.js` (OAuth handlers)
- Frontend: `CalendarSettingsPage.jsx` (connect/disconnect UI)

**Estimated effort:** 1-2 days

---

### Phase 2: Schedule Confirmation & Calendar Sync

**Rationale:** Delivers immediate user value (schedules appear in Google Calendar). Calendar sync is non-blocking—failures don't prevent scheduling, which maintains core app functionality.

**Delivers:**
- Confirming schedule creates event in both partners' calendars
- Cancelling schedule deletes event from both calendars
- Calendar sync status visible to users ("Synced ✓" badge)
- Graceful handling of calendar API failures (logged, non-blocking)

**Addresses features:**
- "Add to personal calendar" (write integration)
- "Cancel scheduled activity" (with calendar cleanup)

**Avoids pitfalls:**
- Pitfall #3: Race conditions (transaction boundaries around confirm)
- Architectural pattern: Service-triggered side effects (calendar sync in transaction, but best-effort)

**Components:**
- Service: Extend `scheduleService.confirmSchedule()` to call `calendarService.createCalendarEvent()`
- Service: Extend `scheduleService.cancelSchedule()` to call `calendarService.deleteCalendarEvent()`
- Frontend: Show "Synced to Google Calendar ✓" badge

**Estimated effort:** 1 day (integration of existing components)

---

### Phase 3: Auto-Completion & Lifecycle

**Rationale:** Reduces manual tracking friction. Auto-completion logic already exists (runs every 60s), just needs enhancement with grace period and duration support.

**Delivers:**
- Activities auto-complete when scheduled end_time passes (+ grace period)
- Duration-based auto-completion if activity has duration estimate
- Manual completion anytime after scheduled start
- Notifications when activities auto-complete

**Addresses features:**
- "Auto-complete when scheduled time passes"
- "Auto-complete with duration" (should-have feature)

**Avoids pitfalls:**
- Pitfall #8: Auto-completion without grace period (15-30 minute buffer)
- Testing with fake timers (Jest 30 / Vitest 4 upgrades)

**Components:**
- Service: Enhance `scheduleService.autoCompleteSchedules()` with grace period logic
- Background job: Already exists, refine query to use duration + grace buffer
- Notification: Create "completed" notification for both users

**Estimated effort:** 1 day

---

### Phase 4: Conflict Detection (Optional)

**Rationale:** Nice-to-have UX enhancement, not blocking core functionality. Soft warning (not blocking) respects user flexibility while preventing accidental double-booking.

**Delivers:**
- Warning when proposed time conflicts with existing calendar events
- Conflict detection at proposal time (checks proposer's calendar)
- User can still confirm despite conflicts (soft warning)
- Conflict list shows event titles and times

**Addresses features:**
- "Conflict detection before proposal" (should-have feature)

**Avoids pitfalls:**
- Pitfall #5: Calendar write without conflict detection (read sync added)
- Anti-pattern avoided: Not blocking confirmation on conflicts (soft warning only)

**Components:**
- Route: `GET /schedule/:id/conflicts`
- Controller: `scheduleController.checkConflicts()`
- Service: `calendarService.checkConflicts()` (query Google Calendar)
- Frontend: `ConflictWarning.jsx` component

**Estimated effort:** 1-2 days

**Note:** Can be skipped for MVP if timeline is tight. Add in v1.1 based on user feedback.

---

### Phase 5: Notification System

**Rationale:** Notification delivery enhances UX but isn't blocking (Socket.io already provides real-time updates to open app). Build fallback-first (in-app "Requests" tab), then layer on push notifications.

**Delivers:**
- In-app notification badge (unread count)
- Immediate notifications for proposals, acceptances, cancellations
- Optional: Batch notifications for scoring requests (daily digest)
- Web push notifications (if user grants permission)
- Graceful degradation if push denied (in-app fallback)

**Addresses features:**
- "Immediate notification on proposal"
- "Batch notifications for non-urgent items" (optional)

**Avoids pitfalls:**
- Pitfall #4: Notification delivery without acknowledgment (in-app fallback always available)
- Pitfall #6: Batch notification timing conflicts (separate immediate vs batched channels)
- Pitfall #10: Notification permission prompt too early (contextual prompt on first schedule)

**Components:**
- Backend: `web-push` setup, VAPID keys in environment
- Frontend: `NotificationBadge.jsx`, `useNotifications.js` hook
- Service: `notificationService.js` extended with web-push delivery
- Optional: `jobs/notificationBatcher.js` for daily digest (if needed)

**Estimated effort:** 2 days (1 day for badge + in-app, 1 day for web-push)

---

### Phase 6: Testing Infrastructure

**Rationale:** Can run in parallel with implementation phases. Enhanced testing (fake timers, component tests) critical for validating scheduling logic and timezone handling.

**Delivers:**
- Backend tests with fake timers (Jest 30) for auto-completion logic
- Frontend component tests (@testing-library/react) for scheduling UI
- Timezone-aware test scenarios (browser in different timezones)
- OAuth token refresh tests (manually expire tokens, verify recovery)

**Addresses features:**
- "Enhanced testing infrastructure" (from research scope)

**Avoids pitfalls:**
- Pitfall #2: Timezone hell (test with different browser timezones)
- Pitfall #1: OAuth token expiry (test token refresh explicitly)

**Components:**
- Backend: Upgrade Jest to 30.3.0, add fake timer tests
- Frontend: Add Vitest 4.1.2, @testing-library/react, happy-dom
- Tests: `scheduling.test.js`, `ScheduleForm.test.jsx`, timezone scenarios

**Estimated effort:** 2-3 days (can overlap with other phases)

---

### Phase 7: PWA Offline Sync (Deferred)

**Rationale:** Advanced feature. Basic scheduling works without offline sync (users typically schedule while online). Defer until v1.x or v2.

**Delivers:**
- Service worker for offline support
- Queue schedule proposals in IndexedDB when offline
- Sync queued changes when reconnected
- Server-side conflict validation for synced changes

**Addresses features:**
- "PWA offline-first capabilities" (nice-to-have)

**Avoids pitfalls:**
- Pitfall #7: Optimistic sync without conflict resolution (server validation)

**Components:**
- Frontend: `vite-plugin-pwa` with network-first strategy
- Service worker: Queue failed mutations, sync on reconnect
- Backend: Validation layer for synced changes

**Estimated effort:** 3-4 days

**Note:** Skip for MVP. Add only if users report scheduling while offline as pain point.

---

### Phase Ordering Rationale

**Critical path:** Phase 1 → Phase 2 → Phase 3 (foundation → core value → lifecycle completion)

**Parallelizable:** Phase 6 (testing) can run alongside Phases 1-5

**Optional for v1:** Phase 4 (conflict detection), Phase 5 batch notifications, Phase 7 (offline sync)

**Dependencies:**
- Phase 2 depends on Phase 1 (needs OAuth tokens to create events)
- Phase 4 depends on Phase 1 (needs OAuth tokens to read calendar)
- Phase 5 is independent (can be built anytime after Phase 2 for meaningful notifications)
- Phase 7 depends on Phases 1-3 (needs core scheduling working first)

**Why this order avoids pitfalls:**
- Timezone handling and token refresh (hardest to fix) addressed in Phase 1 foundation
- Auto-completion grace period (Pitfall #8) built into Phase 3 from start
- Notification fallback strategy (Pitfall #4) designed into Phase 5 architecture
- Conflict detection at acceptance (Pitfall #3) built into Phase 2 transaction boundaries

---

### Research Flags

**Phases needing deeper research during planning:**

- **Phase 5 (Notification System):** PWA push notification implementation patterns for self-hosted environments. Web Push Protocol + VAPID keys need verification against deployment constraints (HTTPS required, service worker debugging).
  
**Phases with well-documented patterns (skip research-phase):**

- **Phase 1 (Calendar Integration):** OAuth 2.0 is extremely well-documented. Google Calendar API has comprehensive official docs and examples.
- **Phase 2 (Calendar Sync):** Standard CRUD operations. Patterns are straightforward.
- **Phase 3 (Auto-Completion):** Cron jobs with database queries. Simple, established pattern.
- **Phase 4 (Conflict Detection):** Google Calendar API read operations. Well-documented.
- **Phase 6 (Testing):** Jest/Vitest documentation is excellent. Testing patterns are standard.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Versions verified via npm registry (March 2025). All libraries actively maintained. `googleapis` already installed at latest version. Upgrade paths for Jest/Vitest well-documented. |
| Features | HIGH | Proposal/acceptance flow standard across couples apps (Raft, Cozi patterns). Google Calendar integration table stakes (documented in API docs). Notification batching vs immediate is established UX pattern. |
| Architecture | HIGH | Existing codebase analysis shows 70% completion. Service layer, Socket.io, PostgreSQL patterns already implemented. Extensions needed are straightforward (token storage, sync triggers). No restructuring required. |
| Pitfalls | MEDIUM-HIGH | Timezone bugs, OAuth token expiry, race conditions are well-known issues in calendar systems. Prevention strategies based on established patterns. Self-hosted app constraints (no cloud push services) are specific to this deployment but manageable. |

**Overall confidence:** HIGH

### Gaps to Address

1. **PWA push notification reliability in self-hosted environment:** Web Push Protocol works, but delivery reliability without FCM/APNs is lower. **Mitigation:** Build in-app fallback as primary notification mechanism, use web-push as enhancement only.

2. **Google Calendar API rate limits for batched operations:** Free tier allows 1,000,000 queries/day. Two users unlikely to hit this, but conflict detection polling could. **Mitigation:** Use `syncToken` for incremental sync (only fetch changes), cache calendar data for conflict checks.

3. **Timezone handling edge cases:** DST transitions, users traveling to different timezones, calendar events created in different timezones. **Mitigation:** Test explicitly with browser dev tools set to different timezones. Store UTC always, convert to local for display only.

4. **Vite PWA plugin configuration complexity:** `vite-plugin-pwa` has many options, easy to misconfigure service worker scope or caching strategies. **Validation:** During Phase 5 or 7 implementation, allocate time for service worker debugging. Use Chrome DevTools → Application → Service Workers to verify.

5. **Jest 30 migration breaking changes:** Fake timer API changed in Jest 30. **Validation:** Review migration guide during Phase 6: https://jestjs.io/docs/upgrading-to-jest30. May need to update test syntax.

## Sources

### Primary (HIGH confidence)

**npm registry** (verified March 2025):
- googleapis@171.4.0, web-push@3.6.7, vite-plugin-pwa@1.2.0, node-cron@4.2.1, jest@30.3.0, vitest@4.1.2, date-fns@4.1.0, @testing-library/react@16.3.2, happy-dom@20.8.9 (all current versions)

**Official Documentation:**
- Google Calendar API v3 Reference: https://developers.google.com/calendar/api/v3/reference
- OAuth 2.0 for Web Server Applications: https://developers.google.com/identity/protocols/oauth2/web-server
- Web Push Notifications API: https://developer.mozilla.org/en-US/docs/Web/API/Push_API
- Socket.io Documentation: https://socket.io/docs/v4/
- PostgreSQL timestamptz best practices: https://wiki.postgresql.org/wiki/Don%27t_Do_This

**Existing Codebase Analysis:**
- `/home/jimby/tandem/backend/package.json` — Current Jest 29.7.0, Supertest 7.0.0
- `/home/jimby/tandem/frontend/package.json` — Current Vitest 3.0.5, Vite 6.1.0, React 18.3.1
- `/home/jimby/tandem/.planning/codebase/STACK.md` — Confirmed googleapis 171.4.0 already installed
- `/home/jimby/tandem/.planning/codebase/ARCHITECTURE.md` — Confirmed Socket.io real-time, PostgreSQL persistence, service layer pattern implemented
- Existing `calendarService.js`, `scheduleService.js`, `notificationService.js` analyzed (70% complete assessment)

### Secondary (MEDIUM confidence)

**Couples app patterns:**
- Raft (couples calendar app), Cozi (family organizer), TimeTree — Analyzed proposal/acceptance workflows, notification strategies, calendar integration patterns. Common patterns: two-step approval for couples, conflict detection as soft warning, immediate vs batched notification separation.

**Scheduling system knowledge:**
- Industry patterns for calendar integration (timezone handling, OAuth token refresh, conflict detection at proposal and acceptance)
- PWA notification best practices (permission UX, fallback strategies)
- Node.js/PostgreSQL background job patterns (cron with idempotent operations, `FOR UPDATE SKIP LOCKED`)

### Tertiary (needs validation during implementation)

**Self-hosted PWA push notification reliability:** Web Push Protocol standard, but delivery guarantees without cloud infrastructure (FCM/APNs) are lower. Needs real-world testing in deployment environment.

**Google Calendar API behavior with concurrent edits:** Rate limiting, API response times, error messages for revoked permissions, behavior when calendar deleted externally. Needs testing against actual API.

---

*Research completed: 2025-03-31*
*Ready for roadmap: YES*
*Next step: Define detailed requirements and create implementation roadmap based on phase structure above*
