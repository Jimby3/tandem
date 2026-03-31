# Phase 1: Calendar Integration Foundation - Context

**Gathered:** 2026-03-31
**Status:** Ready for planning

<domain>
## Phase Boundary

Secure Google Calendar connection with OAuth2 flow, token persistence with encryption and auto-refresh, timezone handling for UTC storage and local display, and user-managed connection settings from Settings page.

</domain>

<decisions>
## Implementation Decisions

### OAuth Flow UX
- **D-01:** Calendar connection initiated from Settings page with "Connect Calendar" button (clear, expected location)
- **D-02:** OAuth flow uses standard redirect to Google (leaves app temporarily)
- **D-03:** After successful OAuth, user returns to Settings page with success message
- **D-04:** Settings page shows calendar connection status with badge/checkmark indicator

### Token Storage & Security
- **D-05:** OAuth tokens stored in database table per user (follows existing JWT auth pattern)
- **D-06:** Tokens encrypted in database (best practice for OAuth credentials)
- **D-07:** Token refresh checked on every calendar operation (most reliable approach)
- **D-08:** If token refresh fails (user revoked access), show error and prompt re-authentication

### Timezone Handling
- **D-09:** All times stored as UTC in database, converted to display timezone on frontend
- **D-10:** User's display timezone detected automatically from browser (works for PWA)
- **D-11:** Frontend uses date-fns or dayjs for timezone conversions (handles edge cases)
- **D-12:** Google Calendar events created with explicit timezone (e.g., America/New_York)

### Connection Management
- **D-13:** Users disconnect calendar via "Disconnect Calendar" button in Settings page
- **D-14:** Disconnection requires confirmation modal ("This will remove calendar access. Continue?")
- **D-15:** When disconnecting, keep existing scheduled activities but disable future sync
- **D-16:** Reconnection uses same flow as initial connection (Settings page button)

### Agent's Discretion
- Encryption algorithm for token storage (AES-256 or similar standard)
- Database schema for calendar_tokens table
- Error messages for OAuth failures
- Visual design of connection status indicator

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` §Calendar Integration — Requirements CAL-01, CAL-02, CAL-07

### Existing Code Patterns
- `frontend/src/store/slices/authSlice.js` — JWT token pattern (localStorage + Redux)
- `backend/src/services/calendarService.js` — OAuth2 skeleton already exists
- `backend/src/config/env.js` — Google Calendar API configuration

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **authSlice.js**: JWT token management pattern with localStorage + Redux that can inform OAuth token handling on frontend
- **calendarService.js**: Skeleton OAuth2 client setup already exists with getAuthUrl() and getTokensFromCode() functions
- **Express + PostgreSQL**: Standard backend architecture for adding new database tables and routes

### Established Patterns
- **Authentication**: JWT tokens stored in localStorage and Redux state
- **API calls**: Centralized API service in frontend/src/services/api
- **Database**: PostgreSQL with migration support for structured data
- **Error handling**: Redux async thunks with rejectWithValue pattern

### Integration Points
- Settings page (needs to be created or extended) for calendar connection UI
- New database table for storing encrypted OAuth tokens per user
- Backend routes for OAuth callback handling (/auth/google/callback)
- Frontend API service for calendar connection status checks

</code_context>

<specifics>
## Specific Ideas

- Settings page should show clear connection status (connected/disconnected)
- Success message after OAuth should be obvious but not intrusive
- Token encryption is non-negotiable for security
- Timezone detection should be automatic and invisible to user
- Reconnection should be as simple as initial connection (no complexity)

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 01-calendar-integration-foundation*
*Context gathered: 2026-03-31*
