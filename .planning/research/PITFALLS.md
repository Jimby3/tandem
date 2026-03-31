# Pitfalls Research

**Domain:** Calendar Integration, Scheduling, and Notifications for Self-Hosted Couple Activity Planning App
**Researched:** 2025-01-20
**Confidence:** MEDIUM (based on known patterns in calendar/scheduling systems + self-hosted app constraints)

## Critical Pitfalls

### Pitfall 1: OAuth Token Expiry Without Refresh Flow

**What goes wrong:**
Google Calendar API access tokens expire after 1 hour. Without a proper refresh token flow, calendar sync silently fails after initial setup. Users schedule activities that never sync to their calendar, discover this days later, and lose trust in the system.

**Why it happens:**
Initial OAuth setup works perfectly, creating false confidence. Developers test during development (tokens fresh), ship to production, and only discover the issue when users report "calendar stopped working." Self-hosted apps lack centralized monitoring to catch this early.

**How to avoid:**
- Implement automatic token refresh BEFORE the access token expires (use the refresh token)
- Store refresh tokens securely in database (encrypted)
- Add a background job that checks token validity every 30 minutes
- Gracefully handle refresh failures: notify user "Calendar reconnection needed" with one-click re-auth
- Test token expiry explicitly: manually expire tokens in development and verify recovery

**Warning signs:**
- Calendar sync works initially but stops after ~1 hour of app runtime
- No error logs when calendar operations fail
- User reports "it worked yesterday but not today"
- Refresh token not stored or only access token stored

**Phase to address:**
Phase 1 (Calendar Integration Foundation) — Must be built into initial implementation, not added later.

---

### Pitfall 2: Timezone Hell in Scheduling

**What goes wrong:**
Activity scheduled for "6 PM Friday" creates calendar event in wrong timezone. One partner travels or uses device with different timezone settings, and scheduled times become desynchronized. Activities appear at wrong times in calendar, or auto-completion fires hours early/late.

**Why it happens:**
Multiple timezone layers: browser timezone, server timezone, database timezone, calendar API timezone. Developers store times as local time strings ("18:00") without timezone context, or assume server timezone matches user timezone. Self-hosted servers may use UTC or server's local timezone inconsistently.

**How to avoid:**
- **Always store times in UTC** in database (use PostgreSQL `timestamptz` type)
- When user proposes a time, capture browser timezone explicitly (`Intl.DateTimeFormat().resolvedOptions().timeZone`)
- Store the timezone with the scheduled activity for display purposes
- When creating calendar events, use ISO 8601 format with explicit timezone: `2025-03-21T18:00:00-07:00`
- When checking auto-completion, convert scheduled UTC time to current timezone for display
- Test with partners in different timezones (simulate with browser dev tools)

**Warning signs:**
- Storing times as strings without timezone
- Using `new Date()` without explicit timezone handling
- Calendar events created with "floating" time instead of specific timezone
- Auto-completion logic uses server time instead of UTC
- No timezone field in activity scheduling data model

**Phase to address:**
Phase 1 (Scheduling Foundation) — Must be correct from the start; extremely expensive to fix later.

---

### Pitfall 3: Race Conditions in Concurrent Schedule Proposals

**What goes wrong:**
Both partners simultaneously propose schedules for different activities at the same time slot. Both proposals succeed (no conflict detected), both accept each other's proposals, and now they have double-booked the same time. Calendar shows two events scheduled for the same slot.

**Why it happens:**
Conflict detection happens at proposal time, not at acceptance time. Between proposal and acceptance, another activity can be scheduled. With real-time sync via Socket.io, the window is small but still exists. Self-hosted apps often lack transactional consistency across calendar API + database.

**How to avoid:**
- Perform conflict detection at BOTH proposal AND acceptance time
- Use database transactions when accepting proposals: lock the time slot, check conflicts, create event, commit
- When proposal is accepted, re-check calendar for conflicts before finalizing
- If conflict detected at acceptance, notify both partners: "Conflict detected: [ActivityA] and [ActivityB] both scheduled at 6 PM. Choose one."
- Consider pessimistic locking: mark time slot as "pending" during proposal lifecycle
- Sync calendar conflicts on every proposal refresh (in case calendar was edited externally)

**Warning signs:**
- Only checking conflicts at proposal time
- No transaction boundaries around schedule acceptance
- Real-time sync without conflict resolution strategy
- No handling for external calendar edits between proposal and acceptance
- Testing only shows sequential proposals, never concurrent ones

**Phase to address:**
Phase 2 (Schedule Acceptance Flow) — After basic scheduling works, before notifications added.

---

### Pitfall 4: Notification Delivery Without Acknowledgment

**What goes wrong:**
Notification sent: "She proposed [Activity] for Friday 6 PM. Accept?" but never delivered (app closed, network down, push notification blocked). Proposer thinks partner saw it, partner never received it, proposal expires. Creates frustration and "why didn't you respond?" conflicts.

**Why it happens:**
Developers assume notification delivery = notification receipt. PWA notifications are unreliable: require user permission, don't work if app isn't installed, fail silently if service worker isn't running. Self-hosted apps can't use reliable push services (FCM/APNs require cloud infrastructure).

**How to avoid:**
- **Never rely solely on push notifications** for critical actions
- Always show pending proposals in-app ("Requests" tab) as fallback
- Implement delivery confirmation: when notification shown, app sends ack back to server
- If no ack received within 5 minutes, flag proposal as "likely unseen"
- Show proposer notification status: "Seen" / "Delivered" / "Pending"
- Add proposal expiry with grace period (e.g., 24-48 hours, not 1 hour)
- For immediate notifications, also update in-app badge count so user sees on next open

**Warning signs:**
- Only relying on push notifications for schedule proposals
- No in-app fallback for pending actions
- No delivery tracking or read receipts
- Short expiry times (< 24 hours) for critical proposals
- No testing with notifications disabled or app closed

**Phase to address:**
Phase 3 (Notification System) — After scheduling works, when adding notifications.

---

### Pitfall 5: Calendar Write Without Conflict Detection

**What goes wrong:**
User manually edits calendar event in Google Calendar (changes time, deletes it). App doesn't detect external changes and shows stale scheduled time. Auto-completion fires based on old time, or app tries to update deleted event and fails silently.

**Why it happens:**
One-way sync: app writes to calendar but never reads back. Assumes calendar is single source controlled by app. Google Calendar API supports webhooks (push notifications) but self-hosted apps can't receive them without public URL + SSL.

**How to avoid:**
- Poll calendar for changes periodically (every 5-15 minutes for active schedules)
- Use Google Calendar's `syncToken` for incremental sync (efficient, only fetches changes)
- When changes detected, reconcile with app state: if event deleted externally, mark activity as "Schedule cancelled"
- If event time changed externally, show both partners: "Calendar shows 7 PM but app shows 6 PM. Update?"
- Store calendar event ID (`eventId`) when creating events for efficient polling
- Consider read-only mode if bidirectional sync is too complex (Phase 2 feature)

**Warning signs:**
- No code for reading calendar events after creation
- No periodic sync job to check for external changes
- No handling for deleted or modified calendar events
- Testing only covers "app creates event" path, not "user edits in calendar" path
- No `syncToken` usage (fetching full calendar every time is inefficient)

**Phase to address:**
Phase 2 (Calendar Sync Improvements) — After write-only integration works, add read capabilities.

---

### Pitfall 6: Batch Notification Timing Conflicts with Immediacy

**What goes wrong:**
User proposes schedule at 5:45 PM, batch notification scheduled for 6:00 PM. Partner doesn't see proposal until batch fires at 6:00 PM, but proposed time was 6:00 PM. Now there's no time to respond. Proposal feels urgent but system treats it as batched, creating friction.

**Why it happens:**
Mixing batched and immediate notifications without clear rules. Developers batch everything to reduce notification noise, but some actions (schedule proposals, cancellations) require immediate attention. Time-sensitive actions buried in batches lose effectiveness.

**How to avoid:**
- **Separate notification channels: Batched (scoring requests) vs. Immediate (schedule proposals)**
- Immediate notifications: schedule proposals/acceptances/cancellations, Right Now session invites
- Batched notifications: scoring requests, new ideas added, general updates
- For schedule proposals with near-term times (< 24 hours out), always send immediate notification
- Give users in-app control: "Notify me immediately for proposals" toggle
- Test edge cases: proposal for time that's very soon (< 1 hour), proposal while partner offline

**Warning signs:**
- All notifications go through same batching logic
- No differentiation between time-sensitive and non-urgent actions
- Proposal notification delayed when proposed time is imminent
- No user control over notification urgency
- Batch interval is fixed (e.g., always 6 PM) without considering content urgency

**Phase to address:**
Phase 3 (Notification System) — When building notification logic, before deployment.

---

### Pitfall 7: Optimistic Sync Without Conflict Resolution

**What goes wrong:**
Partner A schedules activity for Friday 6 PM (offline). Partner B simultaneously schedules different activity for Friday 6 PM (also offline). Both come online, sync fires, both schedules commit. Now two activities scheduled at same time with no conflict detected.

**Why it happens:**
Optimistic sync queues changes locally and applies them when online. Conflict detection requires server-side validation, but queued changes bypass this. Real-time sync via Socket.io helps but doesn't eliminate offline race conditions. Self-hosted apps lack centralized arbitration for conflicts.

**How to avoid:**
- Server-side conflict validation for ALL schedule changes, even from sync queue
- When conflict detected during sync, reject the change and notify user: "Conflict: [ActivityX] already scheduled at that time"
- Use vector clocks or timestamps to determine which change came first
- For offline changes, mark as "pending server validation" until confirmed
- Show visual indicator when schedule is "locally pending" vs. "server confirmed"
- Consider last-write-wins for non-conflicting changes, but explicit resolution for schedule conflicts

**Warning signs:**
- Sync queue bypasses server validation logic
- No conflict detection when applying queued changes
- Assuming Socket.io prevents all race conditions (it doesn't for offline)
- No differentiation between "locally pending" and "confirmed" state in UI
- Testing only shows online scenarios, never offline concurrent edits

**Phase to address:**
Phase 4 (Offline Sync) — When adding PWA offline capabilities.

---

### Pitfall 8: Auto-Completion Without Grace Period

**What goes wrong:**
Activity scheduled for 7:00 PM auto-completes at 7:00:00 PM sharp. At 6:58 PM, partner proposes to reschedule because plans changed. By the time the other partner sees the notification (7:01 PM), activity is already marked "Done" and moved to history. Now they have to un-complete it manually, which feels broken.

**Why it happens:**
Strict auto-completion logic based on scheduled time. Doesn't account for last-minute changes, delays, or cancellations. Once activity crosses the scheduled time threshold, it's automatically moved to "Done" regardless of context.

**How to avoid:**
- Add grace period for auto-completion: activity auto-completes 15-30 minutes AFTER scheduled end time (start time + duration)
- If activity has no duration, default to 2 hours after start time before auto-completing
- Allow manual completion anytime after scheduled start (don't wait for auto-completion)
- If activity rescheduled/cancelled within grace period, reset auto-completion timer
- Show visual indicator when activity is "in progress" (past start time but before auto-complete)
- Let users manually mark "We didn't do this" to skip auto-completion

**Warning signs:**
- Auto-completion fires exactly at scheduled time, no buffer
- No duration field (or not using it for auto-completion)
- Users frequently manually un-completing activities right after auto-complete
- No way to cancel activity that's "in progress" without completing it
- Grace period testing missing (only testing happy path)

**Phase to address:**
Phase 2 (Auto-Completion Logic) — When implementing scheduled activity lifecycle.

---

### Pitfall 9: Calendar Permission Scope Creep

**What goes wrong:**
OAuth flow requests `.auth/calendar` (full read/write to all calendars). User concerned about privacy: "Why does this app need to see ALL my calendars?" Trust barrier blocks adoption. Self-hosted users are privacy-conscious; overly broad permissions feel invasive.

**Why it happens:**
Developers request broadest scope for simplicity (easier than managing specific calendars). Google Calendar API encourages full calendar access for "write" operations. Easier to request everything upfront than to request incrementally.

**How to avoid:**
- Request minimum viable scope: `calendar.events` (read/write events) rather than full calendar access
- Let users SELECT which calendar to sync to: "Sync Tandem activities to: [Primary Calendar ▼]"
- Store selected calendar ID in user settings
- Only access the chosen calendar, never read/write to others
- Explain permissions in-app before OAuth: "We'll add scheduled activities to your chosen calendar"
- Consider read-only mode as default, write mode as opt-in (reduces permission scope)

**Warning signs:**
- Requesting `calendar` or `calendar.readonly` scopes without user control
- No calendar selection UI (assumes primary calendar)
- OAuth consent screen shows access to "all calendars" when only one is needed
- No in-app explanation of why permissions needed
- Testing only with developer's own calendar (not privacy-conscious users)

**Phase to address:**
Phase 1 (Calendar Integration Foundation) — During initial OAuth setup.

---

### Pitfall 10: Notification Permission Prompt Too Early

**What goes wrong:**
App prompts for notification permission on first load, before user has added any activities or scheduled anything. User reflexively denies (no context for why notifications needed). Once denied, browser makes it very hard to re-enable. Now notifications permanently broken unless user manually goes to browser settings.

**Why it happens:**
Developers want notifications enabled ASAP for better UX. Browser APIs encourage requesting permission early. But users deny unfamiliar prompts by default. PWAs have limited ability to re-prompt after initial denial (Chrome allows after 3+ days, Safari is stricter).

**How to avoid:**
- **Never prompt for notifications on first load**
- Wait until user performs action that NEEDS notifications (scheduling first activity, creating first Right Now session)
- Show "prime the pump" UI first: "Enable notifications to get alerts when [partner] proposes activities"
- Add "Enable Notifications" button in settings so users can opt-in anytime
- If permission denied, show fallback: "Check the Requests tab to see pending proposals"
- Track permission state: if denied, don't re-prompt but show in-app messaging about limitations

**Warning signs:**
- Requesting notification permission on page load or first open
- No contextual explanation before permission prompt
- No fallback for denied permissions
- No way to re-trigger permission request if user dismissed it
- Testing only with notifications already enabled (not testing denial scenario)

**Phase to address:**
Phase 3 (Notification System) — When implementing notification logic, before prompting users.

---

## Technical Debt Patterns

Shortcuts that seem reasonable but create long-term problems.

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Storing times as local time strings without timezone | Simpler data model, easier to display | Timezone bugs when users travel, DST issues, impossible to fix without data migration | **Never acceptable** for scheduling systems |
| Skipping calendar read/sync after write | Faster implementation, fewer API calls | Can't detect external edits, stale data, broken auto-completion | Acceptable for MVP, but must add within 1-2 months |
| Using in-app notifications only (no push) | No permission prompts, no service worker complexity | Users miss time-sensitive proposals when app closed | Acceptable if "Requests" tab is prominent and users check daily |
| Hardcoding batch notification time (e.g., 6 PM daily) | Simple cron job, no user settings to manage | Annoying if partner works night shift or has unusual schedule | Acceptable for v1 with 2 users, customizable in v2 |
| Assuming single calendar per user | Simpler OAuth flow, no calendar selection UI | Power users have multiple calendars (work/personal), forced into wrong calendar | Acceptable for MVP, add selection UI within 3 months |
| No delivery confirmation for notifications | Simpler notification logic, fewer API calls | No way to know if proposal seen, leads to "why didn't you respond?" conflicts | Acceptable if in-app fallback is strong, unacceptable for critical proposals |

## Integration Gotchas

Common mistakes when connecting to external services.

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Google Calendar API | Using `calendarId: 'primary'` without verifying it exists | Fetch calendar list, let user choose, store `calendarId`, handle "calendar deleted" errors |
| Google Calendar API | Creating events without checking quota limits (10,000 requests/day for free tier) | Implement rate limiting, batch operations, cache calendar data, show error if quota exceeded |
| Google Calendar API | Not handling `401 Unauthorized` after token refresh fails | Catch 401 errors, delete stored tokens, show "Reconnect Calendar" prompt, don't fail silently |
| Google Calendar API | Setting event `start` and `end` without `timeZone` field (creates floating events) | Always include `timeZone` in event object: `start: {dateTime: '...', timeZone: 'America/Los_Angeles'}` |
| Google Calendar API | Assuming `insert` succeeds (network errors, calendar read-only, user permissions revoked) | Wrap all API calls in try-catch, store "pending sync" state, retry failed operations, show errors to user |
| Socket.io Real-time Sync | Emitting schedule changes without server-side validation | Validate all changes on server before broadcasting, emit errors back to client if validation fails |
| Socket.io Real-time Sync | Not handling socket disconnection during critical operations (schedule acceptance) | Queue changes locally if socket disconnected, show "Offline" indicator, sync when reconnected |
| PostgreSQL Timestamptz | Using `TIMESTAMP` instead of `TIMESTAMPTZ` (loses timezone info) | Always use `TIMESTAMPTZ` for all time columns, configure Postgres timezone to UTC |
| PWA Service Worker | Caching API responses without version invalidation | Use versioned cache names, clear old caches on update, never cache calendar API responses (always fetch fresh) |

## Performance Traps

Patterns that work at small scale but fail as usage grows.

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Fetching entire calendar history on each sync | Works fine initially, slows down over time | Use Google Calendar `syncToken` for incremental sync, only fetch events in relevant time window (±6 months) | After 100+ scheduled activities |
| Polling calendar every 1 minute for changes | High API quota usage, rate limit errors | Poll every 5-15 minutes, only poll for activities scheduled within next 7 days | After 10+ active schedules (exhausts quota) |
| Sending individual notifications for each pending action | Works for first few activities, becomes spam | Batch notifications by type and time window, let user control frequency | After 10+ pending actions at once |
| Storing all completed activities in main table without archiving | Query performance degrades slowly | Archive completed activities older than 6 months to separate table, add indexes on status + created_at | After 500+ completed activities |
| Real-time syncing every keystroke during activity editing | Feels responsive initially, creates socket congestion | Debounce sync events (300ms), only sync on blur or explicit save | After 2+ users editing simultaneously |
| Not paginating activity history | Initial load is fast, gets slower with usage | Paginate history view (25-50 items per page), lazy load older activities | After 200+ total activities |

**Note:** For a 2-user couple app, most performance traps won't matter. Focus on calendar API quota limits and sync token efficiency.

## Security Mistakes

Domain-specific security issues beyond general web security.

| Mistake | Risk | Prevention |
|---------|------|------------|
| Storing OAuth refresh tokens in plaintext database | Attacker with DB access can read all calendars, create/delete events | Encrypt refresh tokens at rest (use AES-256, store key in environment variable, never in repo) |
| Not validating calendar event data before creating | Malicious input could create spam events in user's calendar | Validate title length (< 200 chars), sanitize descriptions, validate date ranges (not in far past/future) |
| Allowing anyone on local network to access app without PIN | Guests/roommates can see couple's private activities and scheduled plans | Require PIN authentication for every session, no "remember me" beyond 30 days, HTTPS even on local network |
| Not revoking calendar access when user logs out or resets PIN | Old tokens remain valid, previous user can still modify calendar | Implement "disconnect calendar" option, revoke tokens on logout, provide "revoke all access" button |
| Exposing notification content in push notification body | Browser notification shows on lock screen: "She proposed: Doctor appointment Friday 3 PM" visible to others | Keep notification body generic: "New activity proposal", show details only in app after PIN auth |
| No rate limiting on schedule proposals | Buggy client or malicious script creates 100s of proposals, spams partner, exhausts calendar quota | Rate limit: max 10 proposals per user per hour, show error if exceeded, log anomalies |

## UX Pitfalls

Common user experience mistakes in this domain.

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Proposal expires with no warning | Partner finally opens app, sees expired proposal, feels guilty for "missing" it | Show expiry countdown in proposal: "Expires in 18 hours", extend on any interaction, show "Expired" state instead of deleting |
| Calendar sync success/failure is invisible | User doesn't know if calendar integration is working or broken | Show sync status icon: "Synced 2 minutes ago" / "Sync failed, tap to retry", visual confirmation when event created |
| No way to see what's in calendar from within app | User schedules activity in app, checks calendar app separately, confusing which is source of truth | Show upcoming calendar events in app: "Next 7 days" view pulls from Google Calendar, makes calendar visible |
| Notifications don't deep-link to relevant screen | User taps notification, lands on home screen, has to navigate to Requests tab manually | Notifications include deep link: tapping "New proposal" notification opens Requests tab directly at that proposal |
| Can't reschedule without canceling first | Activity scheduled for Saturday, plans change, user has to cancel and re-propose from scratch | Add "Reschedule" button on scheduled activities, preserves all context, just changes time |
| No indication of partner's availability | User proposes Friday 6 PM, doesn't know partner has work event then, proposal rejected | Show partner's calendar conflicts when proposing time (optional feature, requires calendar read permission) |
| Auto-complete moves activity to history invisibly | Activity disappears from main view, user thinks it was deleted | Show notification when activity auto-completes: "Date Night is now complete! 🎉", keep in main view for 24 hours |

## "Looks Done But Isn't" Checklist

Things that appear complete but are missing critical pieces.

- [ ] **Calendar Integration:** OAuth works and creates events — but missing token refresh logic, will break after 1 hour
- [ ] **Calendar Integration:** Events created successfully — but not reading back to detect external edits/deletions
- [ ] **Scheduling:** Conflict detection at proposal time — but not re-checking at acceptance time (race condition)
- [ ] **Scheduling:** Times displayed correctly — but not storing timezone, will break when users travel or during DST transitions
- [ ] **Notifications:** Push notifications sent — but no delivery confirmation, no fallback if notification blocked/failed
- [ ] **Notifications:** Immediate notifications for proposals — but batching proposals with near-term times (no urgency distinction)
- [ ] **Auto-completion:** Activities move to "Done" when scheduled time passes — but no grace period, breaks with last-minute reschedules
- [ ] **Offline Sync:** Changes queue when offline — but no server-side conflict validation when syncing back online
- [ ] **OAuth Permissions:** Calendar access works — but requesting overly broad scope (all calendars instead of selected one)
- [ ] **Error Handling:** Success path works perfectly — but no handling for API rate limits, quota exceeded, network errors, revoked permissions
- [ ] **Real-time Sync:** Schedule changes broadcast via Socket.io — but no validation on server before broadcasting (accepts invalid changes)
- [ ] **Timezone Handling:** Using `timestamptz` in database — but server/database timezone not set to UTC, still storing local times

## Recovery Strategies

When pitfalls occur despite prevention, how to recover.

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| OAuth tokens expired (no refresh flow) | LOW | Add refresh token logic, re-auth users once, test with expired tokens, deploy update |
| Timezone data corrupted (stored as local time) | MEDIUM | Add timezone field to activities table, prompt users for timezone on app open, apply to all existing schedules, migrate data |
| Calendar events created without timezone | MEDIUM | Fetch all events created by app (filter by description tag), update with correct timezone via API batch update, may require user confirmation |
| Double-booked schedules (race condition) | LOW | Detect conflicts retroactively with cron job, notify both partners, add conflict detection to acceptance flow, redeploy |
| Notifications missed (no delivery confirmation) | LOW | Add in-app badge count, make Requests tab more prominent, add delivery tracking, can't retroactively fix missed notifications |
| Calendar write-only (no read sync) | MEDIUM | Add calendar read logic, fetch events periodically, reconcile with app state, show conflicts to users |
| Optimistic sync without validation | MEDIUM | Add server validation layer, reject invalid synced changes, notify users of conflicts, may need to rollback some changes |
| Auto-complete too aggressive (no grace period) | LOW | Add grace period logic, add "undo completion" button, update auto-complete to use duration + buffer |
| Permission scope too broad (privacy concern) | LOW | Add calendar selection UI, request narrower scope, re-auth users (annoying but necessary), update OAuth config |
| Notification prompt too early (denied) | MEDIUM | Remove auto-prompt, add contextual prompt on first schedule, add "Enable Notifications" in settings, can't force browser to re-prompt |

## Pitfall-to-Phase Mapping

How roadmap phases should address these pitfalls.

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| OAuth token expiry without refresh | Phase 1: Calendar Integration Foundation | Test by manually expiring tokens, verify auto-refresh works, check logs for refresh errors |
| Timezone hell in scheduling | Phase 1: Scheduling Foundation | Test with browsers in different timezones, verify UTC storage, check calendar event timezone field |
| Race conditions in concurrent proposals | Phase 2: Schedule Acceptance Flow | Test by simulating concurrent proposals (two devices), verify conflict detection at acceptance |
| Notification delivery without ack | Phase 3: Notification System | Test with notifications disabled, verify in-app fallback works, test delivery tracking |
| Calendar write without conflict detection | Phase 2: Calendar Sync Improvements | Manually edit event in Google Calendar, verify app detects change within 15 minutes |
| Batch notification timing conflicts | Phase 3: Notification System | Test proposing activity with near-term time, verify immediate notification sent (not batched) |
| Optimistic sync without conflict resolution | Phase 4: Offline Sync | Test offline concurrent edits, verify server rejects conflicts, verify user sees conflict notification |
| Auto-completion without grace period | Phase 2: Auto-Completion Logic | Schedule activity with duration, verify completion waits for end time + grace period |
| Calendar permission scope creep | Phase 1: Calendar Integration Foundation | Review OAuth consent screen, verify only accessing selected calendar, test with privacy-conscious user |
| Notification permission prompt too early | Phase 3: Notification System | Test fresh install, verify no prompt on first load, verify contextual prompt on first schedule |

## Sources

**Google Calendar API:**
- Google Calendar API documentation (official): https://developers.google.com/calendar/api/guides/overview
- Google Calendar API quota limits: https://developers.google.com/calendar/api/guides/quota
- OAuth 2.0 token refresh: https://developers.google.com/identity/protocols/oauth2/web-server#offline

**Timezone Handling:**
- PostgreSQL timestamptz best practices: https://wiki.postgresql.org/wiki/Don%27t_Do_This#Date.2FTime_storage
- JavaScript timezone handling (Intl API): https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat
- Known pattern: Always store UTC, convert to local for display

**PWA Notifications:**
- Web Push Notifications API: https://developer.mozilla.org/en-US/docs/Web/API/Push_API
- Notification permission best practices: https://web.dev/push-notifications-permissions-ux/
- Known pattern: Self-hosted PWAs have limited push reliability without FCM/APNs

**Self-Hosted Considerations:**
- Known pattern from personal experience: Self-hosted apps need extra error handling for network issues, can't rely on cloud services
- Known pattern: OAuth refresh tokens require secure storage, encryption at rest
- Known pattern: Two-user apps have unique race condition patterns (concurrent edits very likely)

**Scheduling Systems:**
- Known pattern from calendar app development: Conflict detection must happen at both proposal and acceptance
- Known pattern: Timezone bugs are the #1 cause of calendar integration rewrites
- Known pattern: Auto-completion grace periods prevent user frustration with last-minute changes

**Notification Systems:**
- Known pattern: Mixing batched and immediate notifications without clear rules creates UX confusion
- Known pattern: Notification permission denial is hard to recover from in browsers
- Known pattern: In-app fallback is mandatory for critical actions (never rely solely on push)

**Couple App Specific:**
- Known pattern: Two users means high likelihood of concurrent actions (both online at same time)
- Known pattern: Trust is critical; silent failures (calendar not syncing) kill adoption
- Known pattern: Privacy-conscious users (self-hosted audience) scrutinize permissions carefully

---
*Pitfalls research for: Calendar Integration, Scheduling, and Notifications in Self-Hosted Couple Activity Planning App*
*Researched: 2025-01-20*
*Confidence: MEDIUM — Based on established patterns in calendar/scheduling systems, OAuth flows, and self-hosted app constraints. Unable to verify with external web search tools, but pitfalls reflect well-documented issues in this domain.*
