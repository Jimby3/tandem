# Phase 1 Calendar Integration - Manual Verification Guide

**Date:** 2026-04-03  
**Status:** Ready for manual testing  
**Automated Tests:** ✅ All passing (21 backend + 11 frontend)

---

## Prerequisites

- Real Google account with Google Calendar access
- Multiple devices or VPN to test different timezones
- Calendar events can be created/deleted
- Dev environment running on localhost:3001

---

## Test 1: CSRF Protection Verification

### Objective
Verify CSRF tokens prevent unauthorized OAuth callback attacks.

### Test Steps

#### 1.1 Valid OAuth Flow
1. Navigate to Settings > Calendar Settings
2. Click "Connect Google Calendar"
3. Complete Google OAuth consent screen
4. **Expected:** Redirected back to Tandem with "Calendar Connected!" message
5. **Expected:** Calendar status shows "Connected" with green indicator
6. **Verify:** No CSRF errors in browser console or backend logs

#### 1.2 Invalid CSRF Token (Simulated Attack)
1. Start OAuth flow (click "Connect Google Calendar")
2. Copy the generated OAuth URL before redirecting
3. Manually modify the URL's `state` parameter (change CSRF token)
   - Extract state: `state={"userId":1,"csrf":"abc123"}`
   - Change to: `state={"userId":1,"csrf":"INVALID"}`
4. Paste modified URL in browser
5. **Expected:** 403 Forbidden error page
6. **Expected:** Message: "Security Validation Failed - CSRF token mismatch"
7. **Expected:** Calendar NOT connected

#### 1.3 Reused CSRF Token
1. Complete valid OAuth flow (save callback URL from browser history)
2. Calendar should now be connected
3. Disconnect calendar
4. Try to access the saved callback URL again (replay attack)
5. **Expected:** 403 Forbidden (CSRF token already used/cleared from session)

### Success Criteria
- ✅ Valid OAuth flows complete without errors
- ✅ Invalid CSRF tokens rejected with 403
- ✅ CSRF tokens cannot be reused
- ✅ Session clears CSRF after successful validation

### Status: ⬜ Not tested

---

## Test 2: Timezone Handling Verification

### Objective
Verify calendar events display in correct timezone for users worldwide.

### Test Case 2.1: Eastern Time (America/New_York)

1. **Setup:**
   - Set browser timezone to America/New_York (EST/EDT)
   - Or use VPN to Eastern US location
   - Disconnect and reconnect calendar to trigger timezone detection

2. **Create Calendar Event:**
   - Create activity in Tandem scheduled for **3:00 PM local time**
   - Confirm the activity

3. **Verify in Google Calendar:**
   - Open Google Calendar (web or mobile)
   - Find the synced event
   - **Expected:** Event shows **3:00 PM EST** (or EDT depending on season)
   - **Not:** 3:00 PM in any other timezone

4. **Verify in Database:**
   ```sql
   SELECT start_time AT TIME ZONE 'UTC' as utc_time FROM scheduled_activities ORDER BY id DESC LIMIT 1;
   ```
   - **Expected:** UTC time should be **8:00 PM UTC** (20:00) in winter, **7:00 PM UTC** (19:00) in summer

5. **Check Timezone Storage:**
   ```sql
   SELECT timezone FROM users WHERE id = YOUR_USER_ID;
   ```
   - **Expected:** `America/New_York`

### Test Case 2.2: Japan Standard Time (Asia/Tokyo)

1. **Setup:**
   - Change browser timezone to Asia/Tokyo (JST)
   - Update timezone in Tandem Settings to Asia/Tokyo
   - Or use VPN to Japan location and reconnect calendar

2. **Create Calendar Event:**
   - Create activity scheduled for **7:00 PM local time** (19:00 JST)
   - Confirm the activity

3. **Verify in Google Calendar:**
   - **Expected:** Event shows **7:00 PM JST**
   - **CRITICAL:** Event should NOT show as 7:00 PM EST (which would be wrong day!)
   - **CRITICAL:** Event should be on same calendar day as created in Tandem

4. **Verify in Database:**
   ```sql
   SELECT start_time AT TIME ZONE 'UTC' as utc_time FROM scheduled_activities ORDER BY id DESC LIMIT 1;
   ```
   - **Expected:** UTC time should be **10:00 AM UTC** (10:00) same day
   - JST is UTC+9, so 19:00 JST = 10:00 UTC

5. **Edge Case - Date Boundary:**
   - Create activity at **11:00 PM JST**
   - **Expected:** Google Calendar shows 11:00 PM JST on same day
   - **Expected:** Database shows 2:00 PM UTC (14:00) same day
   - **Not:** Wrong date or timezone rollover errors

### Test Case 2.3: UTC (Europe/London in Winter)

1. **Setup:**
   - Set browser timezone to UTC or Europe/London
   - Update timezone in Settings to UTC

2. **Create Calendar Event:**
   - Create activity scheduled for **2:00 PM UTC** (14:00)
   - Confirm the activity

3. **Verify in Google Calendar:**
   - **Expected:** Event shows **2:00 PM UTC** or **2:00 PM GMT**

4. **Verify in Database:**
   - **Expected:** UTC time is **2:00 PM UTC** (14:00)
   - No conversion needed since both display and storage are UTC

### Test Case 2.4: Timezone Change Mid-Session

1. **Setup:**
   - Connect calendar with timezone America/New_York
   - Create and confirm activity for 3:00 PM EST

2. **Change Timezone:**
   - Go to Settings > Timezone Settings
   - Change to Asia/Tokyo
   - Save changes

3. **Create New Activity:**
   - Create activity for 7:00 PM JST
   - Confirm activity

4. **Verify:**
   - **Expected:** Old event still shows 3:00 PM EST in Google Calendar
   - **Expected:** New event shows 7:00 PM JST in Google Calendar
   - **Expected:** Both events correctly stored as UTC in database

### Success Criteria
- ✅ EST events show correct Eastern Time in Google Calendar
- ✅ JST events show correct Japan Time (not EST!)
- ✅ JST events on correct calendar day (no date shift)
- ✅ UTC events match database times exactly
- ✅ All times stored as UTC in database
- ✅ Timezone changes apply to future events only
- ✅ No hardcoded 'America/New_York' references remain in code

### Status: ⬜ Not tested

---

## Test 3: Token Expiry Fix Verification

### Objective
Verify token expiry calculation uses Google's expiry_date correctly.

### Test Steps

1. **Initial Connection:**
   - Connect Google Calendar
   - Note the connection time

2. **Check Token Expiry in Database:**
   ```sql
   SELECT expiry, expiry - NOW() as time_until_expiry FROM calendar_tokens WHERE user_id = YOUR_USER_ID;
   ```
   - **Expected:** Expiry is approximately 1 hour (3600 seconds) from connection time
   - **Not:** 2 hours (which would indicate the bug is still present)

3. **Wait for Near-Expiry:**
   - Option A: Wait ~55 minutes and test calendar operation
   - Option B: Manually set expiry to past time in DB (fast but requires DB access)
   ```sql
   UPDATE calendar_tokens SET expiry = NOW() - INTERVAL '1 minute' WHERE user_id = YOUR_USER_ID;
   ```

4. **Trigger Token Refresh:**
   - Create a new calendar event in Tandem
   - Backend should detect expired token and refresh automatically

5. **Verify Refresh:**
   - Check backend logs for "Refreshing access token"
   - **Expected:** No API errors about invalid tokens
   - **Expected:** Event successfully created in Google Calendar
   - **Expected:** Database shows new expiry ~1 hour in future

### Success Criteria
- ✅ Initial token expiry is ~1 hour (not 2 hours)
- ✅ Expired tokens automatically refresh before API calls
- ✅ No "invalid token" errors from Google Calendar API
- ✅ Refreshed tokens have correct expiry (~1 hour from refresh)

### Status: ⬜ Not tested

---

## Test 4: End-to-End Flow

### Objective
Verify complete calendar integration works seamlessly.

### Test Steps

1. **Fresh Start:**
   - Disconnect calendar if connected
   - Clear browser cache/cookies
   - Log out and log back in to Tandem

2. **Connect Calendar:**
   - Navigate to Settings > Calendar Settings
   - Click "Connect Google Calendar"
   - Complete OAuth flow
   - **Expected:** Success message and green "Connected" status
   - **Expected:** Timezone auto-detected and displayed

3. **Create Activity:**
   - Go to schedule/activities page
   - Create new activity with specific time
   - Confirm/schedule the activity

4. **Verify Sync:**
   - Open Google Calendar in new tab
   - **Expected:** Event appears within 5 seconds
   - **Expected:** Event title: "Tandem: [Activity Name]"
   - **Expected:** Event time matches scheduled time in your timezone

5. **Update Activity:**
   - Edit activity time in Tandem
   - **Expected:** Google Calendar event updates (if implemented)

6. **Delete Activity:**
   - Delete/cancel activity in Tandem
   - **Expected:** Google Calendar event deleted (if implemented)

7. **Disconnect Calendar:**
   - Go to Settings > Calendar Settings
   - Click "Disconnect Google Calendar"
   - Confirm disconnection
   - **Expected:** Success message
   - **Expected:** Status shows "Not Connected"

### Success Criteria
- ✅ OAuth flow completes without errors
- ✅ Timezone auto-detected correctly
- ✅ Events sync to Google Calendar immediately
- ✅ Event times are correct in user's timezone
- ✅ Disconnection works cleanly

### Status: ⬜ Not tested

---

## Known Limitations (Out of Scope for Phase 1)

These are documented but NOT failures:
- ⚠️ Event updates: Changes to Tandem activities don't update Google Calendar events
- ⚠️ Event metadata: Calendar events don't include full activity description or tags
- ⚠️ Proactive refresh: Tokens only refresh on-demand, not proactively before expiry
- ⚠️ Multi-provider: Only Google Calendar supported (Apple/Outlook planned for future)

---

## Troubleshooting

### Calendar Not Connecting
- Check backend logs for OAuth errors
- Verify GOOGLE_CALENDAR_CLIENT_ID and GOOGLE_CALENDAR_CLIENT_SECRET in .env
- Verify redirect URL matches Google Cloud Console settings
- Check network tab for 403/500 errors

### Wrong Timezone in Google Calendar
- Verify timezone stored in database: `SELECT timezone FROM users WHERE id = X`
- Check backend logs for getUserTimezone() calls
- Verify frontend sends timezone in OAuth callback URL
- Try manually updating timezone in Settings

### CSRF Errors
- Check req.session.oauthCsrf exists in backend logs
- Verify express-session middleware loaded before routes
- Check SESSION_SECRET in .env
- Try clearing cookies and reconnecting

### Token Expiry Issues
- Check token expiry in database vs. current time
- Verify no "Date.now() +" in token expiry calculation (should be fixed)
- Test with manually expired token to verify refresh works

---

## Reporting Test Results

After completing manual tests, update this document:

1. Mark each test status: ✅ Pass | ❌ Fail | ⏭️ Skipped
2. Note any issues found
3. Take screenshots of failures
4. Copy database queries output for verification
5. Update VERIFICATION.md with final results

---

## Next Steps After Verification

1. If all tests pass → Mark Phase 1 complete ✅
2. If tests fail → File bugs, fix, re-test
3. Create VERIFICATION.md documenting test results
4. Update RETROACTIVE_AUDIT.md marking bugs as resolved
5. Clean up any console.log or TODO comments
6. Prepare for Phase 2

---

**Estimated Testing Time:** 1-2 hours  
**Required:** Real Google account, ability to change timezones or use VPN
