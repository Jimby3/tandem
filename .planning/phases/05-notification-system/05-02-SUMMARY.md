---
phase: 05-notification-system
plan: 02
subsystem: api
tags: [notifications, scheduling, digest, push, cron]
requires:
  - phase: 05-01
    provides: push subscription persistence, notification dedupe foundation
provides:
  - Immediate persist-first schedule notifications for propose/confirm/cancel with best-effort push
  - Daily scoring/new-idea digest dispatch at user-local morning hour
  - Cron wiring for digest runner in backend app loop
affects: [phase-05-plan-03, requests-fallback, notification-delivery]
tech-stack:
  added: []
  patterns:
    - Persist notification rows before push attempts
    - Non-blocking push try/catch around schedule transitions
    - User-local digest window gating with per-user/day dedupe
key-files:
  created:
    - backend/src/services/digestService.js
    - backend/tests/services/digestService.test.js
  modified:
    - backend/src/services/scheduleService.js
    - backend/src/services/notificationService.js
    - backend/src/services/scoreService.js
    - backend/src/services/activityService.js
    - backend/src/app.js
    - backend/src/config/env.js
    - backend/tests/schedule.test.js
    - backend/tests/services/notificationService.test.js
key-decisions:
  - "Split push sending into sendImmediatePushToUser so schedule flows can persist-first then push non-blocking."
  - "Use configurable NOTIFICATION_DIGEST_LOCAL_HOUR (default 08:00) and per-user local-date dedupe for digest dispatch."
patterns-established:
  - "Immediate schedule notifications now follow createNotification -> sendImmediatePushToUser boundary."
  - "Digest cron invokes runDailyDigest every minute but sends only in each user's local hour window."
requirements-completed: [NOTIF-01, NOTIF-02, NOTIF-03, NOTIF-04, NOTIF-07, NOTIF-08]
duration: 6m
completed: 2026-04-04
---

# Phase 05 Plan 02: Integrate immediate schedule notifications and timezone-aware daily digest pipeline Summary

**Schedule propose/confirm/cancel events now persist in-app notifications first and attempt push second, while scoring/new-idea events are batched into one local-morning digest.**

## Performance

- **Duration:** 5m 58s
- **Started:** 2026-04-04T02:09:42Z
- **Completed:** 2026-04-04T02:15:40Z
- **Tasks:** 2
- **Files modified:** 10

## Accomplishments
- Added RED tests for NOTIF-01/02/03/04/08 plus non-blocking push failure coverage.
- Implemented immediate schedule notification integration for propose, confirm, and cancel transitions.
- Added digest service and cron wiring for user-local morning daily digest with duplicate-window protection.

## Task Commits

1. **Task 1: Add RED tests for immediate schedule notifications and daily digest behavior** - `6387004` (test)
2. **Task 2: Integrate immediate schedule notifications and implement daily digest service + cron** - `0b31b40` (feat)

## Files Created/Modified
- `backend/src/services/digestService.js` - Local-morning digest aggregation and dispatch orchestration.
- `backend/src/services/scheduleService.js` - Immediate schedule lifecycle notification + push integration.
- `backend/src/services/notificationService.js` - Added explicit `sendImmediatePushToUser` helper.
- `backend/src/services/scoreService.js` - Added scoring digest candidate query.
- `backend/src/services/activityService.js` - Added new-idea digest candidate query.
- `backend/src/app.js` - Added digest cron loop.
- `backend/src/config/env.js` - Added digest hour config.
- `backend/tests/schedule.test.js` - Added NOTIF immediate flow and non-blocking failure tests.
- `backend/tests/services/digestService.test.js` - Added digest daily-window and dedupe tests.
- `backend/tests/services/notificationService.test.js` - Updated for notification service push-send split.

## Decisions Made
- Introduced a dedicated push send helper in notification service so call sites can enforce persist-first behavior explicitly.
- Used local-time window keys (`userId:YYYY-MM-DD`) in digest service to block duplicate sends within the same local morning.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Created missing digest service module**
- **Found during:** Task 1 RED verification (`tests/services/digestService.test.js` import failure)
- **Issue:** Planned digest service file did not exist, preventing task completion.
- **Fix:** Implemented `backend/src/services/digestService.js` and wired tests/services to it.
- **Files modified:** `backend/src/services/digestService.js`, `backend/tests/services/digestService.test.js`
- **Verification:** `cd backend && npm test -- tests/services/digestService.test.js --runInBand`
- **Committed in:** `0b31b40`

**2. [Rule 3 - Blocking] Realigned notification service tests after push-send refactor**
- **Found during:** Task 2 post-implementation verification
- **Issue:** Existing notification service unit test expected extra query calls from inline push logic.
- **Fix:** Updated mock response sequence in `notificationService.test.js` to match persist-first return contract.
- **Files modified:** `backend/tests/services/notificationService.test.js`
- **Verification:** `cd backend && npm test -- tests/services/notificationService.test.js --runInBand`
- **Committed in:** `0b31b40`

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** Both fixes were required to complete planned behavior and keep test suite aligned.

## Issues Encountered
- None beyond auto-fixed blocking issues.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- Backend immediate + digest notification pipeline is in place for Phase 05-03 frontend/PWA wiring.
- Requests fallback remains durable because notification persistence happens before push attempts.

## Self-Check: PASSED
- FOUND: `.planning/phases/05-notification-system/05-02-SUMMARY.md`
- FOUND: `6387004`
- FOUND: `0b31b40`
