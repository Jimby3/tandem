# Roadmap: Tandem

## Overview

Tandem is completing its v1 milestone by adding scheduling, calendar integration, and notification capabilities to the existing activity planning core. This roadmap builds on the 70% complete infrastructure to deliver seamless scheduling with Google Calendar sync, real-time notifications, automated lifecycle management, data export, comprehensive testing, and PWA offline capabilities.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 01: Calendar Integration Foundation** - OAuth tokens, timezone handling, and calendar connection (NEEDS REWORK: see RETROACTIVE_AUDIT.md)
- [ ] **Phase 02: Core Scheduling & Countdown** - Propose/accept/cancel workflow and countdown widget
- [ ] **Phase 03: Calendar Sync & Conflicts** - Write schedules to Google Calendar with conflict detection
- [ ] **Phase 04: Auto-Completion & Lifecycle** - Automated activity completion and lifecycle management
- [ ] **Phase 05: Notification System** - Push notifications with batching and fallback mechanisms
- [ ] **Phase 06: Export & Backup** - Data export and restore capabilities
- [ ] **Phase 07: Testing & PWA** - Test infrastructure and offline-first capabilities

## Phase Details

### Phase 01: Calendar Integration Foundation
**Goal**: Users can securely connect their Google Calendar with automatic token refresh
**Depends on**: Nothing (first phase)
**Requirements**: CAL-01, CAL-02, CAL-07
**Status**: 🔴 NEEDS REWORK - 65% implemented but with critical bugs (see RETROACTIVE_AUDIT.md)
**Success Criteria** (what must be TRUE):
  1. ✅ User can connect their Google Calendar via OAuth2 flow
  2. ⚠️ OAuth tokens persist across sessions and refresh automatically before expiry (BUG: token expiry calculation)
  3. ✅ User can disconnect and reconnect their calendar from settings
  4. ❌ All times are stored in UTC and displayed in user's local timezone correctly (HARDCODED timezone)
**Plans**: Will be recreated via /gsd-discuss-phase → /gsd-plan-phase workflow

Plans:
- TBD

### Phase 02: Core Scheduling & Countdown
**Goal**: Users can propose, accept, and manage schedules with visual countdown to next activity
**Depends on**: Phase 1
**Requirements**: SCHED-01, SCHED-02, SCHED-03, SCHED-04, SCHED-05, SCHED-06, SCHED-07, COUNT-01, COUNT-02, COUNT-03, COUNT-04
**Success Criteria** (what must be TRUE):
  1. User can propose a schedule for an activity with specific date/time
  2. Partner receives immediate notification of the schedule proposal
  3. Partner can accept or decline the proposed schedule from the Requests tab
  4. When both partners accept, activity moves to "Scheduled" status
  5. Either partner can cancel a scheduled activity (returns to "Ready to Schedule")
  6. Home page displays countdown timer showing time remaining until next scheduled activity
  7. Schedule proposal expires automatically when proposed time passes without acceptance
**Plans**: 3 plans
**UI hint**: yes

Plans:
- [x] 05-01-PLAN.md — Build backend push/subscription + dedupe/non-blocking notification foundation
- [x] 05-02-PLAN.md — Integrate immediate schedule notifications and timezone-aware daily digest pipeline
- [x] 05-03-PLAN.md — Implement PWA push handlers, settings opt-in flow, and Requests fallback UX

### Phase 03: Calendar Sync & Conflicts
**Goal**: Scheduled activities sync bidirectionally with Google Calendar and warn of conflicts
**Depends on**: Phase 2
**Requirements**: CAL-03, CAL-04, CAL-05, CAL-06, CAL-08
**Success Criteria** (what must be TRUE):
  1. When schedule is confirmed, event appears in both partners' Google Calendars
  2. When schedule is cancelled, calendar event is deleted from both calendars
  3. Calendar event includes activity title, description, location, and correct time
  4. User receives soft warning if proposed time conflicts with existing calendar events
  5. When activity is marked "Done", calendar event is updated or deleted
**Plans**: 1 plans

Plans:
- [ ] 03-01-PLAN.md — Harden calendar sync lifecycle (confirm/cancel/done) and conflict warning contract with backend/frontend test coverage

### Phase 04: Auto-Completion & Lifecycle
**Goal**: Activities automatically complete when scheduled time passes with grace period
**Depends on**: Phase 3
**Requirements**: SCHED-08, SCHED-09
**Success Criteria** (what must be TRUE):
  1. Activity auto-completes when scheduled end time passes plus grace period
  2. If activity has duration estimate, end time is calculated automatically
  3. User can manually mark activity "Done" anytime after scheduled start time
  4. Both partners receive notification when activity auto-completes
**Plans**: 4 plans

Plans:
- [x] 04-01-PLAN.md — Implement backend lifecycle completion contract (grace timing, manual done endpoint, realtime payloads)
- [x] 04-02-PLAN.md — Persist completion notifications and reconcile frontend lifecycle state via sockets
- [x] 04-03-PLAN.md — Close manual-done frontend plumbing gap (thunk + scheduleDone socket reconciliation)
- [x] 04-04-PLAN.md — Add confirmed schedule visibility and manual done UX with before-start rejection handling

### Phase 05: Notification System
**Goal**: Users receive timely notifications via push with in-app fallback
**Depends on**: Phase 2
**Requirements**: NOTIF-01, NOTIF-02, NOTIF-03, NOTIF-04, NOTIF-05, NOTIF-06, NOTIF-07, NOTIF-08
**Success Criteria** (what must be TRUE):
  1. Partner receives immediate push notification for schedule proposals and cancellations
  2. User receives batched daily notifications for scoring requests and new ideas
  3. Push notifications work when PWA is installed on home screen
  4. In-app "Requests" tab shows all pending notifications as fallback
  5. Notification delivery failures don't block schedule acceptance
  6. Each notification is sent only once without duplicate alerts
**Plans**: 4 plans
**UI hint**: yes

Plans:
- [x] 05-01-PLAN.md — Build backend push/subscription + dedupe/non-blocking notification foundation
- [x] 05-02-PLAN.md — Integrate immediate schedule notifications and timezone-aware daily digest pipeline
- [x] 05-03-PLAN.md — Implement PWA push handlers, settings opt-in flow, and Requests fallback UX
- [x] 05-04-PLAN.md — Close diagnosed push enable blocker (VAPID config contract + actionable missing-config UX)

### Phase 06: Export & Backup
**Goal**: Users can export all data and restore from backup
**Depends on**: Phase 4
**Requirements**: EXPORT-01, EXPORT-02, EXPORT-03, EXPORT-04
**Success Criteria** (what must be TRUE):
  1. User can export all activities as JSON from settings
  2. User can export all remember entries as JSON from settings
  3. Export includes complete activity history with dates and metadata
  4. User can restore data from exported JSON with one-click action
**Plans**: 3 plans
**UI hint**: yes

Plans:
- [x] 06-01-PLAN.md — Create Wave 0 RED fixtures and export/restore contract tests for backend + Settings UI
- [x] 06-02-PLAN.md — Implement authenticated backend backup export/restore API with canonical envelope and transactional restore
- [x] 06-03-PLAN.md — Wire Settings backup download/upload UX to backend endpoints with passing regression tests

### Phase 07: Testing & PWA
**Goal**: Comprehensive test coverage and offline-first PWA capabilities
**Depends on**: Phase 6
**Requirements**: TEST-01, TEST-02, TEST-03, TEST-04, TEST-05, TEST-06, TEST-07, PWA-01, PWA-02, PWA-03, PWA-04, PWA-05
**Success Criteria** (what must be TRUE):
  1. Backend has unit tests for scheduling, calendar, and notification services
  2. Backend has integration tests for complete schedule workflow
  3. Frontend has tests for countdown widget and schedule proposal flow
  4. All timezone handling is tested with different browser timezone settings
  5. Service worker supports offline viewing of activities
  6. Changes made offline sync automatically when connection returns
  7. Push notification permissions are requested at appropriate time with context
**Plans**: TBD

Plans:
- TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 01. Calendar Integration Foundation | 0/TBD | Not started | - |
| 02. Core Scheduling & Countdown | 0/TBD | Not started | - |
| 03. Calendar Sync & Conflicts | 0/TBD | Not started | - |
| 04. Auto-Completion & Lifecycle | 0/TBD | Not started | - |
| 05. Notification System | 0/TBD | Not started | - |
| 06. Export & Backup | 0/TBD | Not started | - |
| 07. Testing & PWA | 0/TBD | Not started | - |
