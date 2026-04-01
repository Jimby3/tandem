---
phase: 01-calendar-integration-foundation
plan: 03
type: execute
wave: 3
depends_on: [01, 02]
files_modified:
  - backend/src/tests/services/calendarService.test.js
  - backend/src/tests/api/calendar/oauth.test.js
  - frontend/src/tests/components/CalendarConnectButton.test.tsx
  - frontend/src/tests/components/CalendarStatus.test.tsx
  - frontend/src/tests/pages/CalendarSettings.test.tsx
  - frontend/src/tests/utils/timezone.test.ts
autonomous: true
requirements: [CAL-01, CAL-02, CAL-07]
must_haves:
  truths:
    - "Calendar OAuth flow has comprehensive test coverage"
    - "Backend service tests cover token storage, refresh, and disconnection"
    - "Frontend component tests cover user interactions and API calls"
  artifacts:
    - path: "backend/src/tests/services/calendarService.test.js"
      provides: "Unit tests for calendarService methods"
      min_lines: 50
    - path: "backend/src/tests/api/calendar/oauth.test.js"
      provides: "API endpoint tests for OAuth flow"
      min_lines: 40
    - path: "frontend/src/tests/components/CalendarConnectButton.test.tsx"
      provides: "Component tests for connect button"
      min_lines: 30
    - path: "frontend/src/tests/components/CalendarStatus.test.tsx"
      provides: "Component tests for status display"
      min_lines: 30
    - path: "frontend/src/tests/pages/CalendarSettings.test.tsx"
      provides: "Page tests for settings UI"
      min_lines: 40
    - path: "frontend/src/tests/utils/timezone.test.ts"
      provides: "Utility tests for timezone conversions"
      min_lines: 25
---

# Plan 03: Testing for Calendar Integration Foundation

## Objective

Establish comprehensive test coverage for calendar integration:
- Backend service and API tests
- Frontend component and integration tests
- Edge case and error handling tests

**Purpose:** Ensures calendar integration is robust, handles errors gracefully, and maintains quality through automated testing.

**Output:** Full test suite covering all backend and frontend calendar functionality.

## Context

Read before executing:
- `.planning/PROJECT.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `.planning/phases/01-calendar-integration-foundation/01-CONTEXT.md`
- `.planning/phases/01-calendar-integration-foundation/01-RESEARCH.md`
- `.planning/codebase/ARCHITECTURE.md`
- `.planning/codebase/STACK.md`
- `.planning/codebase/TESTING.md` (if exists)

## Tasks

### Task 1: Write backend tests for calendar service and API endpoints

**Type:** auto

**Files:**
- `backend/src/tests/services/calendarService.test.js`
- `backend/src/tests/api/calendar/oauth.test.js`

**Action:**
- For calendarService.test.js:
  - Test getAuthUrl() returns valid OAuth URL
  - Test handleOAuthCallback() stores tokens correctly
  - Test refreshAccessToken() refreshes expired tokens
  - Test disconnectCalendar() removes tokens
  - Mock googleapis and DB calls
- For oauth.test.js:
  - Test POST /api/calendar/connect returns OAuth URL
  - Test GET /api/calendar/callback handles valid and invalid codes
  - Test POST /api/calendar/disconnect removes user tokens
  - Test authentication is enforced
  - Mock service layer

**Verify:**
```bash
npm test -- backend/src/tests/services/calendarService.test.js && npm test -- backend/src/tests/api/calendar/oauth.test.js
```

**Done:** All backend tests pass, cover success and failure cases, mock external dependencies.

### Task 2: Write frontend tests for calendar components and utilities

**Type:** auto

**Files:**
- `frontend/src/tests/components/CalendarConnectButton.test.tsx`
- `frontend/src/tests/components/CalendarStatus.test.tsx`
- `frontend/src/tests/pages/CalendarSettings.test.tsx`
- `frontend/src/tests/utils/timezone.test.ts`

**Action:**
- For CalendarConnectButton.test.tsx:
  - Test button triggers connect API call
  - Test button shows loading state during API call
  - Test error handling
- For CalendarStatus.test.tsx:
  - Test status displays correctly (connected/disconnected)
  - Test last sync time displays in local timezone
  - Test handles missing data gracefully
- For CalendarSettings.test.tsx:
  - Test page renders CalendarConnectButton and CalendarStatus
  - Test disconnect flow
  - Test error handling
- For timezone.test.ts:
  - Test UTC to local timezone conversion
  - Test timestamp formatting
  - Test edge cases (DST, different timezones)
- Mock API calls using jest/vitest per project conventions

**Verify:**
```bash
npm test -- frontend/src/tests/components/CalendarConnectButton.test.tsx && npm test -- frontend/src/tests/components/CalendarStatus.test.tsx && npm test -- frontend/src/tests/pages/CalendarSettings.test.tsx && npm test -- frontend/src/tests/utils/timezone.test.ts
```

**Done:** All frontend tests pass, cover user interactions, API mocking, timezone logic.

## Verification

- All backend and frontend tests pass
- Test coverage includes success paths, error cases, and edge cases
- OAuth flow, token refresh, and disconnect are thoroughly tested
- Frontend components and utilities have unit tests
- No regressions in existing tests

## Success Criteria

- Comprehensive test coverage for calendar integration
- OAuth flow, token management, and UI interactions are tested
- Tests serve as documentation for expected behavior
- CI/CD pipeline can run tests automatically

## Output

After completion, create `.planning/phases/01-calendar-integration-foundation/01-03-SUMMARY.md`
