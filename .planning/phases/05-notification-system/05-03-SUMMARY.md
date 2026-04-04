---
phase: 05-notification-system
plan: 03
subsystem: ui
tags: [pwa, push, service-worker, react, vitest]
requires:
  - phase: 05-01
    provides: push subscription endpoints and non-blocking notification delivery
provides:
  - service worker push display and notification click routing
  - settings push opt-in flow wired to subscription endpoints
  - Requests fallback messaging for pending notification-backed actions
affects: [notifications, requests, settings, pwa]
tech-stack:
  added: []
  patterns: [service-worker push handlers, explicit push opt-in CTA, Requests-as-fallback UX]
key-files:
  created:
    - frontend/src/services/pushApi.js
    - frontend/src/tests/pwa/pushServiceWorker.test.js
  modified:
    - frontend/public/sw.js
    - frontend/src/components/Settings/NotificationSettings.jsx
    - frontend/src/pages/RequestsPage.jsx
    - frontend/src/tests/pages/RequestsPage.test.jsx
key-decisions:
  - "Push enablement is explicit from Settings via an 'Enable Push Notifications' CTA."
  - "Requests remains the canonical in-app fallback surface when push delivery fails."
patterns-established:
  - "Service worker handles both push payload display and notification click deep-linking to Requests."
  - "Push opt-in flow degrades safely when Notification or service worker APIs are unavailable."
requirements-completed: [NOTIF-05, NOTIF-06]
duration: 11m
completed: 2026-04-04
---

# Phase 05 Plan 03: PWA Push Handlers + Requests Fallback Summary

**Installed-PWA push notifications now render through service worker handlers, while Settings opt-in and Requests fallback copy keep notification actions accessible when push transport fails.**

## Performance

- **Duration:** 11 min
- **Started:** 2026-04-04T20:06:00Z
- **Completed:** 2026-04-04T20:17:00Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments
- Added RED tests for service worker push/notificationclick behavior and Requests fallback rendering.
- Implemented push event + notificationclick handlers in `frontend/public/sw.js`.
- Added `pushApi` subscription orchestration and wired explicit Settings CTA: **Enable Push Notifications**.
- Updated Requests UI and tests with fallback empty/error copy for push-failure scenarios.

## Task Commits

1. **Task 1: Add RED tests for service worker push handlers and Requests fallback rendering** - `5bf1f77` (test)
2. **Task 2: Implement push opt-in flow, service worker handlers, and Requests fallback wiring** - `5dcb732` (feat)

## Files Created/Modified
- `frontend/src/tests/pwa/pushServiceWorker.test.js` - RED coverage for push and fallback behavior.
- `frontend/src/tests/pages/RequestsPage.test.jsx` - fallback queue/error/empty-state behavior tests.
- `frontend/public/sw.js` - push payload handling + notification click routing.
- `frontend/src/services/pushApi.js` - permission + subscription flow for `/notifications/subscriptions`.
- `frontend/src/components/Settings/NotificationSettings.jsx` - explicit push opt-in CTA and result messaging.
- `frontend/src/pages/RequestsPage.jsx` - canonical fallback copy and push-failure messaging.

## Decisions Made
- Kept existing `main.jsx` service worker registration unchanged because it already safely registers `'/sw.js'`.
- Added defensive payload JSON parsing in service worker push handler to avoid runtime breaks on malformed push data.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Plan verify command used unsupported Vitest flag**
- **Found during:** Task 1 verification
- **Issue:** `--runInBand` is a Jest flag and fails in Vitest.
- **Fix:** Ran equivalent Vitest commands without `--runInBand`.
- **Files modified:** None (execution command adjustment only)
- **Verification:** Target test files executed and produced expected RED/GREEN outcomes.
- **Committed in:** `5bf1f77` (task workflow)

**2. [Rule 2 - Missing Critical] Hardened service worker push payload parsing**
- **Found during:** Task 2 implementation
- **Issue:** `event.data.json()` can throw on malformed payloads and break notification handling.
- **Fix:** Wrapped payload parse in `try/catch` with safe empty fallback object.
- **Files modified:** `frontend/public/sw.js`
- **Verification:** `npm test -- src/tests/pwa/pushServiceWorker.test.js src/tests/pages/RequestsPage.test.jsx`
- **Committed in:** `5dcb732`

---

**Total deviations:** 2 auto-fixed (1 blocking, 1 missing critical)  
**Impact on plan:** Both changes preserved plan intent and improved execution reliability without scope creep.

## Issues Encountered
- Vitest CLI incompatibility with `--runInBand`; resolved by running native Vitest commands.

## User Setup Required
None - no external service configuration required for this plan’s code changes.

## Next Phase Readiness
- Frontend push and fallback behavior are in place and test-backed.
- Ready for follow-on notification UX/integration work that builds on these handlers and APIs.

## Known Stubs
None.

## Self-Check: PASSED
