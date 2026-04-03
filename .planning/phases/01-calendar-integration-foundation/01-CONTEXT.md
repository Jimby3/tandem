# Phase 1: Calendar Integration Foundation - Context

**Gathered:** 2026-03-31  
**Updated:** 2026-04-03 (post-audit decisions)  
**Status:** Ready for re-planning (fixing bugs in existing 65% implementation)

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
- **D-07a:** **[NEW]** Token expiry uses Google's expiry_date directly (not Date.now() + expiry_date) - fixes bug
- **D-07b:** **[NEW]** Token refresh triggered on-demand when calendar operations need it (not proactive background job)
- **D-08:** If token refresh fails (user revoked access), show error and prompt re-authentication
- **D-08a:** **[NEW]** CSRF protection: store random state token in session before OAuth redirect, validate on callback

### Timezone Handling
- **D-09:** All times stored as UTC in database, converted to display timezone on frontend
- **D-10:** User's display timezone detected automatically from browser (works for PWA)
- **D-10a:** **[UPDATED]** Timezone auto-detected and stored in database on first calendar connection (users table, timezone column)
- **D-10b:** **[NEW]** Timezone can be manually updated in Settings if auto-detection is wrong
- **D-11:** Frontend uses date-fns or dayjs for timezone conversions (handles edge cases)
- **D-12:** **[UPDATED]** Google Calendar events created with user's stored timezone (not hardcoded)

### Connection Management
- **D-13:** Users disconnect calendar via "Disconnect Calendar" button in Settings page
- **D-14:** Disconnection requires confirmation modal ("This will remove calendar access. Continue?")
- **D-15:** When disconnecting, keep existing scheduled activities but disable future sync
- **D-16:** Reconnection uses same flow as initial connection (Settings page button)

### Testing & Verification
- **D-17:** **[NEW]** Implement actual tests (not just stubs) - Jest/Vitest setup required
- **D-18:** **[NEW]** Test coverage: OAuth flow, token refresh, timezone conversion, CSRF validation
- **D-19:** **[NEW]** Manual verification with real Google account in non-EST timezone (e.g., UTC, PST, JST)

### Agent's Discretion
- Encryption algorithm for token storage (AES-256 or similar standard)
- Database schema for calendar_tokens table (already exists, may need timezone column in users table)
- Error messages for OAuth failures
- Visual design of connection status indicator
- Test framework setup (Jest vs Vitest)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` §Calendar Integration — Requirements CAL-01, CAL-02, CAL-07

### Existing Code Patterns
- `frontend/src/store/slices/authSlice.js` — JWT token pattern (localStorage + Redux)
- `backend/src/services/calendarService.js` — **~65% implemented with critical bugs (see RETROACTIVE_AUDIT.md)**
- `backend/src/config/env.js` — Google Calendar API configuration
- `backend/src/models/CalendarToken.js` — Token model exists and functional
- `frontend/src/components/CalendarSettings.jsx` — UI components exist

### Known Issues to Fix
- **BUG-01:** Token expiry calculation doubles time (lines 44-45, 84-85 in calendarService.js)
- **BUG-02:** Timezone hardcoded to 'America/New_York' (lines 137, 143 in calendarService.js)
- **BUG-03:** No CSRF validation in OAuth callback (oauth.js)
- **GAP-01:** No timezone storage in users table
- **GAP-02:** Test stubs exist but not implemented (all tests are TODOs)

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
- Timezone detection should be automatic and invisible to user (auto-detect on first connection, store in DB)
- Reconnection should be as simple as initial connection (no complexity)
- **Keep existing code** - fix bugs systematically rather than rebuild
- **Manual testing required** - verify timezone handling with real Google account in non-EST timezone

</specifics>

<deferred>
## Deferred Ideas

- Proactive token refresh (background job 24h before expiry) - deferred, using on-demand refresh instead
- Database-based CSRF token storage - deferred, using simpler session-based approach
- Automatic token refresh middleware on every request - deferred, using per-operation check instead

</deferred>

<audit_context>
## Audit Findings (2026-04-03)

**See:** `.planning/phases/01-calendar-integration-foundation/RETROACTIVE_AUDIT.md`

**Summary:**
- 65% implementation exists (OAuth flow, database, UI components all built)
- Critical bugs: token expiry calculation, hardcoded timezone, no CSRF validation
- This context update addresses those gaps with clear decisions
- Downstream agents: keep existing code, fix bugs systematically per this context

</audit_context>

---

*Phase: 01-calendar-integration-foundation*
*Context gathered: 2026-03-31*
