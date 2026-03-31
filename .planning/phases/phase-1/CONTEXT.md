# Phase 1: Calendar Integration Foundation

## Phase Goal
Users can securely connect their Google Calendar with automatic token refresh

## Requirements Covered
- CAL-01: User can connect their Google Calendar via OAuth2
- CAL-02: OAuth tokens are securely stored in database with refresh capability
- CAL-07: Access tokens auto-refresh when expired (transparent to user)

## Decisions

### OAuth Flow Implementation
**Decision:** Use Google OAuth2 web server flow with offline access
**Rationale:** Existing googleapis library already installed supports this pattern. Offline access gives us refresh tokens for background sync.
**Impact:** User completes OAuth once, tokens refresh automatically without re-authentication

### Token Storage Strategy
**Decision:** Store in new `user_calendar_tokens` table with columns: user_id, access_token, refresh_token, token_expiry, created_at, updated_at
**Rationale:** Database-backed (not filesystem) ensures tokens survive server restarts. Expiry tracking enables proactive refresh.
**Impact:** Tokens persist across sessions, can be revoked via settings

### Timezone Handling
**Decision:** Store all timestamps as UTC in PostgreSQL `timestamptz`, capture browser timezone at proposal time, convert for display only
**Rationale:** Research identified timezone bugs as #1 rewrite trigger. UTC storage is industry standard, eliminates ambiguity.
**Impact:** Activities scheduled in different timezones display correctly for both partners

### Settings UI for Connection
**Decision:** Add "Connect Google Calendar" button to Settings page, OAuth opens in new window/tab, callback redirects to success page
**Rationale:** Settings is the natural place for integrations. New window preserves app state, callback confirms success visually.
**Impact:** User-initiated connection, clear feedback, easy disconnect/reconnect

### Token Refresh Strategy
**Decision:** Check token expiry before every calendar API call, refresh if <5 minutes remaining, fail gracefully if refresh fails
**Rationale:** Proactive refresh prevents mid-operation failures. 5-minute buffer handles clock skew. Graceful degradation keeps app usable.
**Impact:** Calendar sync never fails due to expired tokens during normal operation

### Error Handling
**Decision:** Calendar connection failures show friendly error in Settings ("Couldn't connect to Google Calendar. Try again?"), schedule operations degrade gracefully (skip calendar sync, schedule still works)
**Rationale:** Calendar integration is enhancement, not blocker. Core scheduling must work even if calendar fails.
**Impact:** App remains usable if user's Google account has issues

## Implementation Notes

### Existing Infrastructure
- `backend/src/services/calendarService.js` already has OAuth flow and calendar event CRUD
- `googleapis@171.4.0` already installed
- Just needs token persistence layer

### New Components
- Database migration for `user_calendar_tokens` table
- Settings UI for OAuth initiation
- OAuth callback route (`GET /auth/google/callback`)
- Token refresh middleware (checks expiry before calendar operations)

### Database Schema
```sql
CREATE TABLE user_calendar_tokens (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  token_expiry TIMESTAMPTZ NOT NULL,
  scope TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);
```

### Success Criteria Checklist
- [ ] User can connect their Google Calendar via OAuth2 flow
- [ ] OAuth tokens persist across sessions and refresh automatically before expiry
- [ ] User can disconnect and reconnect their calendar from settings
- [ ] All times are stored in UTC and displayed in user's local timezone correctly

## Out of Scope
- Reading partner's calendar for conflicts (v2 - requires dual OAuth consent)
- Multiple calendar support (Apple, Outlook) - v2
- Calendar event editing from app (one-way sync sufficient for v1)

## Risks & Mitigations
- **Risk:** OAuth consent screen confusing for non-technical users
  - **Mitigation:** Add explanatory text before OAuth: "We need access to create events when you schedule activities"
- **Risk:** Token refresh fails silently, calendar sync stops working
  - **Mitigation:** Log refresh failures, show Settings banner: "Calendar connection expired. Reconnect?"
- **Risk:** Browser timezone detection unreliable
  - **Mitigation:** Use `Intl.DateTimeFormat().resolvedOptions().timeZone` (standard browser API), fallback to UTC offset

## References
- Research: `.planning/research/STACK.md` (OAuth token refresh patterns)
- Research: `.planning/research/PITFALLS.md` (timezone handling warnings)
- Existing code: `backend/src/services/calendarService.js`
