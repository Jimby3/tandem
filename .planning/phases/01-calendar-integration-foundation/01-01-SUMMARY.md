---
phase: 01-calendar-integration-foundation
plan: 01
status: complete
completed_at: 2026-04-01T04:03:00Z
duration: ~15min
tasks_completed: 3
files_created: 4
files_modified: 2
commits: 3
---

# Summary: Backend Calendar Integration Foundation

## Objective Achieved

✅ Established backend foundation for Google Calendar integration with:
- Database schema for secure OAuth2 token storage
- Token management with automatic refresh logic
- API endpoints for OAuth2 connect/disconnect flow
- Service layer for Google Calendar API integration

## Tasks Completed

### Task 1: Database Migration and ORM Model ✅

**Created:**
- `backend/src/db/migrations/016_create_calendar_tokens.sql`
  - `calendar_tokens` table with user_id FK, provider enum, access/refresh tokens, UTC expiry
  - Indexes on user_id and expiry for efficient lookups
  - Update trigger for automatic updated_at timestamp
  - UNIQUE constraint on (user_id, provider) to prevent duplicates

- `backend/src/models/CalendarToken.js`
  - `findOne(userId, provider)` - retrieve token
  - `create({userId, provider, accessToken, refreshToken, expiry})` - UPSERT pattern for reconnection
  - `update(userId, {accessToken, refreshToken, expiry})` - refresh tokens
  - `destroy(userId, provider)` - delete connection
  - `isExpired(token, thresholdMs)` - check if token needs refresh (default 5min buffer)

**Commit:** `feat: add calendar tokens migration and ORM model` (5e27a61)

### Task 2: OAuth2 Service Logic ✅

**Modified:**
- `backend/src/services/calendarService.js`
  - `getAuthUrl(userId)` - generates OAuth URL with state parameter and forced consent
  - `handleOAuthCallback(code, userId)` - exchanges authorization code for tokens and stores in DB
  - `refreshAccessToken(userId)` - proactive token refresh with 5-minute expiry buffer
  - `disconnectCalendar(userId)` - removes user's calendar connection
  - `getValidTokens(userId)` - internal helper that auto-refreshes if needed
  - Updated `createCalendarEvent`, `deleteCalendarEvent`, `checkConflicts` to use userId and auto-refresh

**Approach:**
- All timestamps stored and handled in UTC (TIMESTAMPTZ in PostgreSQL)
- Tokens automatically refresh when expiry < 5 minutes
- Refresh token preserved across refreshes (Google doesn't always return new one)
- State parameter in OAuth URL contains userId for callback validation

**Commit:** `feat: implement OAuth2 token management in calendar service` (844a007)

### Task 3: API Endpoints ✅

**Created:**
- `backend/src/api/calendar/oauth.js`
  - `POST /api/calendar/connect` - returns Google OAuth2 URL for frontend redirect
  - `GET /api/calendar/callback` - handles Google callback, validates state, stores tokens
  - `POST /api/calendar/disconnect` - revokes calendar access by deleting tokens
  - All endpoints protected by `authenticateToken` middleware
  - Proper error handling with appropriate HTTP status codes (400, 403, 404, 500)

**Modified:**
- `backend/src/app.js`
  - Registered calendar OAuth routes at `/api/calendar`
  - Added import for `calendarOAuthRouter`

**Commit:** `feat: add OAuth2 API endpoints for calendar integration` (84cd6d8)

## Verification Status

### Must-Haves Checklist

✅ **Truths:**
- User can connect their Google Calendar via OAuth2 (backend endpoints ready)
- OAuth tokens are securely stored in PostgreSQL with TIMESTAMPTZ expiry
- Tokens refresh automatically when < 5 minutes to expiry
- User can disconnect and reconnect calendar via API

✅ **Artifacts:**
- `backend/src/db/migrations/016_create_calendar_tokens.sql` - 31 lines, complete schema
- `backend/src/models/CalendarToken.js` - 95 lines, exports CalendarToken with all CRUD methods
- `backend/src/services/calendarService.js` - exports getAuthUrl, handleOAuthCallback, refreshAccessToken, disconnectCalendar
- `backend/src/api/calendar/oauth.js` - 3 endpoints (connect, callback, disconnect)

✅ **Key Links:**
- oauth.js → calendarService.js via import (line 3-6)
- calendarService.js → CalendarToken model via import (line 4) and CRUD calls

## Technical Decisions

1. **UPSERT Pattern in CalendarToken.create()**
   - Used `ON CONFLICT (user_id, provider) DO UPDATE` to handle reconnection gracefully
   - Prevents errors when user disconnects and reconnects

2. **Proactive Token Refresh**
   - 5-minute expiry buffer to avoid mid-request expirations
   - `refreshAccessToken()` checks expiry before every calendar API call via `getValidTokens()`
   - Automatic and transparent to API consumers

3. **State Parameter for Security**
   - userId embedded in OAuth state parameter
   - Callback validates state matches authenticated user to prevent CSRF

4. **UTC Everywhere**
   - All timestamps use PostgreSQL TIMESTAMPTZ
   - JavaScript Date objects converted to UTC before storage
   - Eliminates timezone bugs identified in research

## Known Gaps

- ⚠️ No automated tests yet (covered in Plan 03)
- ⚠️ No frontend UI yet (covered in Plan 02)
- ⚠️ Environment variables not documented in .env.example (should add: GOOGLE_CALENDAR_CLIENT_ID, GOOGLE_CALENDAR_CLIENT_SECRET, GOOGLE_CALENDAR_REDIRECT_URL)

## Next Steps

1. Execute Plan 02 (Frontend Calendar Integration UI)
2. Execute Plan 03 (Testing for Calendar Integration)
3. Add environment variable documentation
4. Run integration tests with real Google OAuth flow

## Requirements Satisfied

- **CAL-01:** User can connect/disconnect Google Calendar ✅ (backend ready)
- **CAL-02:** OAuth tokens stored securely with auto-refresh ✅
- **CAL-07:** Calendar integration foundation established ✅
