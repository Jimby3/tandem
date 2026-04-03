# Retroactive Audit: Phase 1 Calendar Integration

**Date:** 2026-04-03  
**Status:** Phase marked complete but needs rework  
**Completion Estimate:** 65%

## Why This Audit Exists

Phase 1 was executed without proper GSD planning workflow (no `/gsd-discuss-phase`, rushed planning). This audit documents what was actually built vs. what the phase promised, so we can restart properly without losing the ~65% of working code.

---

## Phase 1 Original Goal

**Goal:** Users can securely connect their Google Calendar with automatic token refresh

**Success Criteria:**
1. ✅ User can connect their Google Calendar via OAuth2 flow
2. ⚠️ OAuth tokens persist across sessions and refresh automatically before expiry (BUG: expiry calculation incorrect)
3. ✅ User can disconnect and reconnect their calendar from settings
4. ❌ All times are stored in UTC and displayed in user's local timezone correctly (HARDCODED to America/New_York)

**Verdict:** 2.5 / 4 criteria met (**62.5%**)

---

## What Was Built

### ✅ Fully Implemented

#### Backend
- **CalendarToken Model** (`backend/src/models/CalendarToken.js`) - Complete CRUD with expiry checking
- **Calendar Service** (`backend/src/services/calendarService.js`) - OAuth2 flow, token management, event CRUD
- **OAuth API Routes** (`backend/src/api/calendar/oauth.js`):
  - `POST /api/calendar/connect` - Returns OAuth URL
  - `GET /api/calendar/callback` - Handles Google redirect
  - `GET /api/calendar/status` - Connection status
  - `POST /api/calendar/disconnect` - Remove connection
  - `GET /api/calendar/conflicts` - Time conflict checking
- **Database Schema** - `calendar_tokens` table with proper indexes, triggers, cascade deletes
- **Environment Config** - All Google OAuth env vars configured

#### Frontend
- **CalendarSettings.jsx** - Full settings page with connect/disconnect UI
- **CalendarConnectButton.jsx** - OAuth redirect button
- **CalendarStatus.jsx** - Shows connection status with timestamps
- **calendar.js** - API client wrapper functions

#### Integration
- Calendar events created when activities are confirmed
- Events deleted when schedules cancelled
- Event IDs stored in `scheduled_activities` table

### ⚠️ Partial/Buggy Implementation

#### 1. Token Expiry Calculation - **CRITICAL BUG**
**Location:** `backend/src/services/calendarService.js` (lines 44-45, 84-85)

**Current Code:**
```javascript
const expiryDate = new Date(Date.now() + (tokens.expiry_date || 3600 * 1000));
```

**Problem:** 
- Google's `tokens.expiry_date` is already a timestamp in milliseconds
- Adding it to `Date.now()` doubles the time: if token expires in 1 hour, code thinks it expires in 2 hours
- **Impact:** Tokens will be used after expiry, causing API failures

**Correct Code:**
```javascript
const expiryDate = new Date(tokens.expiry_date || Date.now() + 3600 * 1000);
```

**Severity:** 🔴 HIGH - Will cause intermittent calendar sync failures

---

#### 2. Hardcoded Timezone - **VIOLATES SUCCESS CRITERION #4**
**Location:** `backend/src/services/calendarService.js` (lines 137, 143)

**Current Code:**
```javascript
start: {
  dateTime: new Date(startTime).toISOString(),
  timeZone: 'America/New_York',  // ❌ HARDCODED
},
end: {
  dateTime: new Date(endTime).toISOString(),
  timeZone: 'America/New_York',  // ❌ HARDCODED
}
```

**Problem:**
- All users see calendar events in Eastern Time regardless of location
- User in Tokyo schedules activity for 7pm JST → Calendar shows 7pm EST (wrong day!)
- Phase 1 requires: "All times stored in UTC and displayed in user's local timezone"

**What's Missing:**
- No `timezone` field in `users` table
- No timezone selection UI
- `getUserTimezone()` exists in frontend utils but not used by backend

**Severity:** 🔴 HIGH - Core requirement not met, affects all calendar events

---

#### 3. No CSRF Protection
**Location:** `backend/src/api/calendar/oauth.js` callback handler

**Current Code:**
```javascript
export async function handleCallback(req, res) {
  const { code, state } = req.query;
  const userId = req.userId; // From auth middleware
  // ❌ 'state' parameter not validated against userId
```

**Problem:**
- OAuth `state` parameter passed to Google but not validated on return
- Opens CSRF attack vector: attacker can link their calendar to victim's account

**Fix Required:**
- Store state token in session/database before redirect
- Validate state matches on callback

**Severity:** 🟡 MEDIUM - Security issue but requires attacker setup

---

#### 4. No Automatic Token Refresh
**Current Behavior:**
- Tokens only refresh when user actively uses calendar feature
- If user doesn't interact for days, token expires silently
- Next calendar operation fails until manual refresh

**Better Approach:**
- Background job that refreshes tokens 24 hours before expiry
- Or: Middleware that checks/refreshes tokens on every authenticated request

**Severity:** 🟡 MEDIUM - Causes user-facing errors after inactivity

---

#### 5. Tests Not Implemented
**Location:** `backend/src/tests/`, `frontend/src/tests/`

**Status:**
- Test stub files exist with TODO comments
- No actual test implementation
- Jest/Vitest not configured
- No test runner setup

**Impact:** Can't verify fixes work, risk of regressions

---

### ❌ Not Implemented

1. **User Timezone Storage**
   - No database field for user timezone preference
   - No timezone selection UI in settings

2. **Calendar Event Display**
   - Users can't view which activities are synced to calendar
   - No calendar sync status indicators on activities

3. **Error Recovery UI**
   - No "Re-authorize Calendar" flow when token becomes invalid
   - No notification when calendar disconnects unexpectedly

4. **Logging & Monitoring**
   - No logging of calendar sync operations
   - No tracking of failed event creation/deletion
   - No retry logic for transient failures

5. **Event Metadata**
   - Calendar events don't include activity details (location, effort, tags)
   - No description field populated
   - No link back to Tandem from calendar event

6. **Multi-Provider Support**
   - Schema supports multiple providers (`provider` column)
   - Only Google implemented (Apple/Outlook stubs exist but empty)

---

## Git History Summary

**Commits:** 15 calendar-related commits between 2026-03-31 and 2026-04-01

Key commits:
- `34c12cd` - Initial calendar service implementation
- `5e27a61` - Database migration and model
- `84cd6d8` - OAuth2 API endpoints
- `6b9bd78` - Frontend components
- `b66fbb0` - Test stubs (not actual tests)
- `87ee64e`, `690c4b4`, `cf6ced4` - Multiple OAuth redirect fixes (suggests iteration without plan)

**Red Flag:** Multiple fixes to OAuth callback suggest trial-and-error development without upfront planning.

---

## Root Cause Analysis

**Why did this happen?**

1. **Skipped `/gsd-discuss-phase`** - No clarification of requirements, edge cases, or design decisions
2. **Incomplete `/gsd-plan-phase`** - Plans existed but lacked:
   - Verification criteria for each task
   - Clear definition of "done"
   - Timezone handling strategy
   - Error handling requirements
3. **No validation step** - Phase marked complete without verifying success criteria
4. **Missing GSD agents** - Agents weren't installed initially, so workflow enforcement was weak

**Lesson:** GSD workflow exists to prevent exactly this - premature completion with hidden bugs and missing requirements.

---

## Next Steps (Restarting Phase 1 Properly)

### Step 1: `/gsd-discuss-phase 1`
**Resolve:**
- How to store user timezone (database? client-side only?)
- What happens when OAuth fails mid-flow?
- Should we keep existing code or rebuild?
- Do we support calendar event descriptions/metadata?
- How do we handle token refresh failures?

### Step 2: `/gsd-plan-phase 1`
**Create plan with:**
- Fix token expiry bug (HIGH priority)
- Fix hardcoded timezone (HIGH priority)
- Add CSRF validation (MEDIUM priority)
- Implement user timezone selection (HIGH priority)
- Add automatic token refresh (MEDIUM priority)
- Implement actual tests (MEDIUM priority)
- Verification: Manual test with real Google account in non-EST timezone

### Step 3: `/gsd-execute-phase 1`
**Execute with:**
- Atomic commits per task
- Run tests after each change
- Verify each success criterion before marking complete

---

## Files to Review Before Restarting

**Must read:**
- `backend/src/services/calendarService.js` - Contains both bugs
- `backend/src/models/CalendarToken.js` - Token expiry logic
- `backend/src/api/calendar/oauth.js` - OAuth flow and CSRF
- `.planning/REQUIREMENTS.md` - CAL-01 through CAL-08 requirements

**Existing plans to reference:**
- `.planning/phases/01-calendar-integration-foundation/01-RESEARCH.md` - Research notes
- `.planning/phases/01-calendar-integration-foundation/01-01-PLAN.md` - Backend plan
- `.planning/phases/01-calendar-integration-foundation/01-02-PLAN.md` - Frontend plan
- `.planning/phases/01-calendar-integration-foundation/01-03-PLAN.md` - Testing plan

---

## Estimated Effort to Complete

- **Fix critical bugs:** ~2 hours
- **Add timezone support:** ~4 hours (DB migration + UI + backend)
- **Add CSRF validation:** ~1 hour
- **Implement tests:** ~6 hours (setup framework + write tests)
- **Manual verification:** ~2 hours (real Google account testing)

**Total:** ~15 hours (vs ~20 hours already spent building the 65%)

---

## Conclusion

**Good news:** ~65% of Phase 1 is built and some parts work correctly.

**Bad news:** Critical bugs (token expiry, timezone) and missing features (user timezone storage, CSRF) mean the phase doesn't meet its success criteria.

**Path forward:** Use this audit to inform `/gsd-discuss-phase 1`, keep the working code, fix bugs systematically, and establish proper planning discipline for remaining phases.
