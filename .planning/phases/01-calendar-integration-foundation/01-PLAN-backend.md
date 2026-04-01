---
phase: 01-calendar-integration-foundation
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - backend/src/db/migrations/2024_01_create_calendar_tokens.sql
  - backend/src/models/CalendarToken.js
  - backend/src/services/calendarService.js
  - backend/src/api/calendar/oauth.js
  - backend/.env.example
autonomous: true
requirements: [CAL-01, CAL-02, CAL-07]
must_haves:
  truths:
    - "User can connect their Google Calendar via OAuth2"
    - "OAuth tokens are securely stored and refreshed automatically"
    - "User can disconnect and reconnect their calendar"
  artifacts:
    - path: "backend/src/db/migrations/2024_01_create_calendar_tokens.sql"
      provides: "Calendar token storage schema"
      min_lines: 15
    - path: "backend/src/models/CalendarToken.js"
      provides: "ORM model for calendar tokens"
      contains: "CalendarToken"
    - path: "backend/src/services/calendarService.js"
      provides: "Google OAuth2 logic, token refresh"
      exports: ["getAuthUrl", "handleOAuthCallback", "refreshAccessToken", "disconnectCalendar"]
    - path: "backend/src/api/calendar/oauth.js"
      provides: "API endpoints for OAuth2 connect/disconnect"
      exports: ["POST /api/calendar/connect", "GET /api/calendar/callback", "POST /api/calendar/disconnect"]
  key_links:
    - from: "backend/src/api/calendar/oauth.js"
      to: "backend/src/services/calendarService.js"
      via: "import and use service methods"
      pattern: "require\\(['\"]\\.\\.\\/services\\/calendarService['\"]\\)"
    - from: "backend/src/services/calendarService.js"
      to: "backend/src/models/CalendarToken.js"
      via: "token CRUD"
      pattern: "CalendarToken\\.(create|findOne|update|destroy)"
---

# Plan 01: Backend Calendar Integration Foundation

## Objective

Establish backend foundation for Google Calendar integration:
- Database schema for OAuth tokens
- Secure token storage and refresh logic
- API endpoints for OAuth2 connect/disconnect
- Service layer for Google OAuth2 and token management

**Purpose:** Enables secure, persistent, and refreshable Google Calendar connections for users, forming the backend basis for all calendar features.

**Output:** Database migration, ORM model, service logic, and API endpoints for OAuth2 flow and token management.

## Context

Read before executing:
- `.planning/PROJECT.md`
- `.planning/ROADMAP.md`
- `.planning/STATE.md`
- `.planning/phases/01-calendar-integration-foundation/01-CONTEXT.md`
- `.planning/phases/01-calendar-integration-foundation/01-RESEARCH.md`
- `.planning/codebase/ARCHITECTURE.md`
- `.planning/codebase/STACK.md`
- `backend/src/services/calendarService.js`

## Tasks

### Task 1: Create database migration and ORM model for calendar tokens

**Type:** auto

**Files:**
- `backend/src/db/migrations/2024_01_create_calendar_tokens.sql`
- `backend/src/models/CalendarToken.js`

**Action:**
- Write SQL migration to create a `calendar_tokens` table with fields: id (PK), user_id (FK), provider (enum: 'google'), access_token, refresh_token, expiry (timestamp, UTC), created_at, updated_at.
- Ensure tokens are stored encrypted at rest (per research: use DB-level encryption or ORM hooks if available).
- Create ORM model `CalendarToken` in backend/src/models/CalendarToken.js matching the schema, with methods for CRUD and token expiry checks.
- Add migration to migration runner if required by project conventions.

**Verify:**
```bash
psql -c "\d calendar_tokens" && node backend/scripts/testModel.js CalendarToken
```

**Done:** Migration applies cleanly, model exposes CRUD, tokens stored encrypted, expiry in UTC.

### Task 2: Implement Google OAuth2 service logic with token refresh

**Type:** auto

**Files:**
- `backend/src/services/calendarService.js`
- `backend/.env.example`

**Action:**
- In calendarService.js, implement:
  - `getAuthUrl(userId)`: returns Google OAuth2 URL with correct scopes and state.
  - `handleOAuthCallback(code, userId)`: exchanges code for tokens, stores in CalendarToken, sets expiry in UTC.
  - `refreshAccessToken(userId)`: checks expiry, uses refresh_token to get new access_token if needed, updates DB.
  - `disconnectCalendar(userId)`: deletes user's calendar token.
- Use googleapis npm package (per research).
- Add required env vars to backend/.env.example: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI.
- Ensure all times are handled in UTC internally.

**Verify:**
```bash
node backend/scripts/testCalendarService.js
```

**Done:** Service methods work for connect, refresh, disconnect; tokens refresh automatically; all times UTC.

### Task 3: Create API endpoints for OAuth2 connect, callback, and disconnect

**Type:** auto

**Files:**
- `backend/src/api/calendar/oauth.js`

**Action:**
- Create POST /api/calendar/connect: returns Google OAuth2 URL for frontend to redirect user.
- Create GET /api/calendar/callback: handles Google redirect, calls handleOAuthCallback, returns success/failure.
- Create POST /api/calendar/disconnect: removes user's calendar token.
- All endpoints must validate user authentication (per ARCHITECTURE.md).
- Use calendarService.js for all logic; do not duplicate.
- Return errors with appropriate status codes and messages.

**Verify:**
```bash
curl -X POST http://localhost:3000/api/calendar/connect -b auth_cookie && curl -X GET http://localhost:3000/api/calendar/callback?code=TEST -b auth_cookie && curl -X POST http://localhost:3000/api/calendar/disconnect -b auth_cookie
```

**Done:** API endpoints return correct responses, integrate with service, enforce auth, handle errors.

## Verification

- Migration applies and table exists with correct columns
- Model supports CRUD and expiry logic
- Service methods connect, refresh, and disconnect tokens, all in UTC
- API endpoints return correct responses and enforce authentication
- Automated tests/scripts pass for all flows

## Success Criteria

- User can connect Google Calendar via OAuth2 (backend)
- Tokens are securely stored and refresh automatically
- User can disconnect and reconnect calendar
- All times handled in UTC

## Output

After completion, create `.planning/phases/01-calendar-integration-foundation/01-01-SUMMARY.md`
