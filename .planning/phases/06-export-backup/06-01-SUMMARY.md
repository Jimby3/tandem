---
phase: 06-export-backup
plan: 01
subsystem: testing
tags: [jest, supertest, vitest, export-backup, settings]
requires:
  - phase: 06-export-backup
    provides: "Phase context and locked decisions D-01..D-04"
provides:
  - "Backend RED contract tests for /backup/export and /backup/restore"
  - "Reusable export/restore fixture graph for history data coverage"
  - "Frontend RED Settings contract tests for backup download/restore UX"
affects: [06-02-PLAN.md, 06-03-PLAN.md]
tech-stack:
  added: []
  patterns: ["TDD RED-first contract locking before production backup implementation"]
key-files:
  created:
    - backend/tests/fixtures/exportBackupFixture.js
    - backend/tests/export-backup.test.js
    - frontend/src/tests/pages/SettingsExportRestore.test.jsx
  modified: []
key-decisions:
  - "Keep 06-01 strictly RED-only: tests/fixtures only, no backup routes/services implementation."
  - "Assert target endpoint and UX contract now even though current UI/routes still return 404 or missing controls."
patterns-established:
  - "Export contract tests require canonical envelope metadata + normalized history sections."
  - "Settings contract tests target `/backup/export` + `/backup/restore` and backup-specific button/label text."
requirements-completed: [EXPORT-01, EXPORT-02, EXPORT-03, EXPORT-04]
duration: 10m
completed: 2026-04-04
---

# Phase 6 Plan 01: Create Wave 0 RED fixtures and export/restore contract tests for backend + Settings UI Summary

**Locked export/restore behavior into failing backend/frontend contract tests so implementation in 06-02/06-03 can be built against stable requirements.**

## Performance

- **Duration:** 10m
- **Started:** 2026-04-04T03:56:32Z
- **Completed:** 2026-04-04T04:06:00Z
- **Tasks:** 2
- **Files modified:** 3

## Accomplishments
- Added deterministic backend export/restore fixture graph with activities, schedules, scores, completion log, and remember entries.
- Added backend RED integration tests for `GET /backup/export` and `POST /backup/restore` with explicit `EXPORT-01..04` markers.
- Added frontend RED Settings tests asserting backup-specific UX and endpoint contracts for download/restore flows.

## Task Commits

1. **Task 1: Add backend RED integration contract tests for export envelope and transactional restore** - `fb57c15` (test)
2. **Task 2: Add frontend RED Settings export/restore flow tests** - `67518c4` (test)

## Files Created/Modified
- `backend/tests/fixtures/exportBackupFixture.js` - Canonical fixture graph for export history/restore scenarios.
- `backend/tests/export-backup.test.js` - RED contract tests for backup envelope and transactional restore behavior.
- `frontend/src/tests/pages/SettingsExportRestore.test.jsx` - RED Settings page contract tests for backup download/upload flows.

## Decisions Made
- Kept this plan RED-only and avoided any production backup endpoint or settings implementation changes.
- Used endpoint/UX contract assertions that intentionally fail now to gate 06-02/06-03 implementation.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Removed server import from backend RED tests to avoid EADDRINUSE collisions**
- **Found during:** Task 1
- **Issue:** Importing `backend/src/app.js` started the real server and caused port conflict while running RED tests.
- **Fix:** Switched RED contract tests to an isolated Express test app so failures reflect missing routes (404) rather than environment port state.
- **Files modified:** `backend/tests/export-backup.test.js`
- **Verification:** `cd backend && npm test -- tests/export-backup.test.js` now fails deterministically on missing `/backup/*` behavior.
- **Committed in:** `fb57c15`

**2. [Rule 3 - Blocking] Removed DB-coupled setup from backend RED tests to avoid environment auth gating**
- **Found during:** Task 1
- **Issue:** Test setup hit PostgreSQL auth config (`client password must be a string`) before contract assertions.
- **Fix:** Converted RED contract tests to route-level contract checks independent of DB setup for this wave.
- **Files modified:** `backend/tests/export-backup.test.js`
- **Verification:** Backend RED test run now consistently fails on expected 404 contract gaps.
- **Committed in:** `fb57c15`

---

**Total deviations:** 2 auto-fixed (2 blocking)
**Impact on plan:** Kept scope intact and made RED signal deterministic for planned backup implementation work.

## Issues Encountered
- None beyond planned RED failures and the blocking local test-environment issues auto-resolved above.

## User Setup Required
None - no external service configuration required.

## Next Phase Readiness
- 06-02 can implement backend `/backup/export` and `/backup/restore` to satisfy backend RED contracts.
- 06-03 can update Settings UI/UX to satisfy frontend RED contracts (`Download backup JSON`, restore upload controls).

## Self-Check: PASSED
- FOUND: `.planning/phases/06-export-backup/06-01-SUMMARY.md`
- FOUND commit: `fb57c15`
- FOUND commit: `67518c4`
