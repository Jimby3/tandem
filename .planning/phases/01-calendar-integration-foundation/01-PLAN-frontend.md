---
phase: 01-calendar-integration-foundation
plan: 02
type: execute
wave: 2
depends_on: [01]
files_modified:
  - frontend/src/components/CalendarConnectButton.tsx
  - frontend/src/components/CalendarStatus.tsx
  - frontend/src/pages/settings/CalendarSettings.tsx
  - frontend/src/utils/timezone.ts
  - frontend/src/api/calendar.ts
autonomous: true
requirements: [CAL-01, CAL-02, CAL-07]
must_haves:
  truths:
    - "User can initiate Google Calendar connect from UI"
    - "User sees connection status and can disconnect/reconnect"
    - "All times displayed in user's local timezone"
  artifacts:
    - path: "frontend/src/components/CalendarConnectButton.tsx"
      provides: "Button to start OAuth2 flow"
      min_lines: 20
    - path: "frontend/src/components/CalendarStatus.tsx"
      provides: "Status indicator for calendar connection"
      min_lines: 20
    - path: "frontend/src/pages/settings/CalendarSettings.tsx"
      provides: "Settings page for calendar connect/disconnect"
      min_lines: 40
    - path: "frontend/src/utils/timezone.ts"
      provides: "Time conversion utilities"
      min_lines: 15
    - path: "frontend/src/api/calendar.ts"
      provides: "Frontend API calls for calendar endpoints"
      min_lines: 30
  key_links:
    - from: "frontend/src/components/CalendarConnectButton.tsx"
      to: "frontend/src/api/calendar.ts"
      via: "onClick triggers connect API"
      pattern: "connectCalendar"
    - from: "frontend/src/components/CalendarStatus.tsx"
      to: "frontend/src/api/calendar.ts"
      via: "fetches connection status"
      pattern: "getCalendarStatus"
    - from: "frontend/src/pages/settings/CalendarSettings.tsx"
      to: "CalendarConnectButton, CalendarStatus"
      via: "renders both components"
      pattern: "<CalendarConnectButton"
---

# Plan 02: Frontend Calendar Integration UI

## Objective

Implement frontend UI and logic for Google Calendar connection:
- UI to initiate OAuth2 flow
- Status display and disconnect/reconnect controls
- Timezone handling for calendar events

**Purpose:** Provides users with a clear, secure, and user-friendly interface to connect/disconnect their Google Calendar and see connection status.

**Output:** React components, API integration, and timezone utilities.

## Context

Read before executing:
- `.planning/PROJECT.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `.planning/phases/01-calendar-integration-foundation/01-CONTEXT.md`
- `.planning/phases/01-calendar-integration-foundation/01-RESEARCH.md`
- `.planning/codebase/ARCHITECTURE.md`
- `.planning/codebase/STACK.md`

## Tasks

### Task 1: Create CalendarConnectButton and CalendarStatus components

**Type:** auto

**Files:**
- `frontend/src/components/CalendarConnectButton.tsx`
- `frontend/src/components/CalendarStatus.tsx`
- `frontend/src/api/calendar.ts`

**Action:**
- CalendarConnectButton: Button that calls POST /api/calendar/connect, redirects user to Google OAuth2 URL on click.
- CalendarStatus: Fetches and displays current connection status (connected/disconnected), shows last sync time in user's local timezone.
- Add API methods in frontend/src/api/calendar.ts: connectCalendar(), getCalendarStatus(), disconnectCalendar().
- Use fetch or axios per project conventions.

**Verify:**
```bash
npm run test:unit -- src/components/CalendarConnectButton.tsx && npm run test:unit -- src/components/CalendarStatus.tsx
```

**Done:** Components render, connect/disconnect flows work, status updates correctly.

### Task 2: Implement CalendarSettings page and timezone utilities

**Type:** auto

**Files:**
- `frontend/src/pages/settings/CalendarSettings.tsx`
- `frontend/src/utils/timezone.ts`

**Action:**
- CalendarSettings: Page that renders CalendarConnectButton and CalendarStatus, allows user to connect, disconnect, and see status.
- Implement disconnect/reconnect logic using disconnectCalendar() API.
- In frontend/src/utils/timezone.ts, add functions to convert UTC timestamps to user's local timezone and format for display.
- Ensure all times shown in UI are local to user, but stored as UTC.

**Verify:**
```bash
npm run test:unit -- src/pages/settings/CalendarSettings.tsx && npm run test:unit -- src/utils/timezone.ts
```

**Done:** Settings page allows connect/disconnect, times display in local timezone, utilities tested.

## Verification

- User can connect/disconnect calendar from settings page
- Status and last sync time display correctly in local timezone
- All API calls work and handle errors gracefully
- Unit tests pass for all new components and utilities

## Success Criteria

- User can initiate OAuth2 flow from UI
- Connection status and last sync time are visible and accurate
- User can disconnect and reconnect calendar
- All times displayed in user's local timezone

## Output

After completion, create `.planning/phases/01-calendar-integration-foundation/01-02-SUMMARY.md`
