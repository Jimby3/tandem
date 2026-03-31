# Feature Research: Scheduling & Calendar Integration

**Domain:** Couple Activity Planning (Scheduling, Calendar, Notifications)
**Researched:** 2024-12-19
**Confidence:** HIGH

## Executive Summary

This research focuses on scheduling, calendar integration, and notification features for Tandem's next milestone. These features transition activities from "agreed upon" to "locked in plans" with real calendar integration.

**Key findings:**
- **Scheduling:** Two-step proposal/acceptance flow is standard for couples apps; reduces friction vs instant scheduling
- **Calendar Integration:** Read + write access is table stakes; conflict detection significantly improves UX
- **Notifications:** Batching for low-priority, immediate for time-sensitive; notification fatigue is the primary risk

**Couples-specific considerations:**
- Mutual consent before calendar commits (proposal flow)
- Clear visibility of who proposed/accepted what (audit trail)
- Cancellation without blame (either partner can cancel)
- Time-sensitive proposals expire gracefully

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| **Propose schedule with date/time** | Core scheduling function; manually entering date/time is standard | LOW | Date/time picker UI; store proposal in DB with proposer ID |
| **Accept/decline proposal** | Two-person approval required for couples apps; prevents unilateral scheduling | LOW | Single API endpoint; real-time notification on response |
| **View scheduled activities list** | Users need to see upcoming plans at a glance | LOW | Filter activities by status="scheduled", sort by date |
| **Cancel scheduled activity** | Plans change; cancellation is expected | LOW | Status transition back to "ready_to_schedule"; notify partner |
| **Add to personal calendar** | Users expect integration with their main calendar (Google, Apple, etc.) | MEDIUM | OAuth flow, Google Calendar API write access |
| **Immediate notification on proposal** | Time-sensitive actions need instant alerts | MEDIUM | Push notifications via Web Push API (PWA) or polling fallback |
| **Proposal expiration** | Prevents stale proposals from cluttering system | LOW | Background job checks expired proposals (e.g., proposed time passed without acceptance) |
| **Show time until activity** | Countdown to next scheduled activity is motivating | LOW | Calculate diff between now and scheduled time; display on homepage |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required, but valuable.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Conflict detection before proposal** | Prevents double-booking; shows respect for partner's time | MEDIUM | Query Google Calendar for conflicts in proposed time window before allowing proposal |
| **Auto-complete when scheduled time passes** | Removes manual "mark as done" friction; activity naturally flows through lifecycle | LOW | Background job checks scheduled activities where end_time < now |
| **Batch notifications for non-urgent items** | Reduces notification fatigue while keeping users informed | MEDIUM | Queue non-urgent notifications (new ideas, ready to schedule) and send once daily |
| **Reschedule (not just cancel)** | Reduces friction when plans change; avoids re-proposing from scratch | MEDIUM | New proposal with activity_id reference; keep original proposal history |
| **Sync activity completion back to calendar** | Calendar reflects reality; "Done" activities update calendar event | LOW | Google Calendar API update event with completion status or delete event |
| **Duration-based auto-completion** | More accurate than fixed end time; accounts for activity length | LOW | If activity has duration estimate, calculate end_time = start_time + duration |
| **Read partner's calendar for conflicts** | Prevents proposing times that conflict with partner's other commitments | HIGH | Requires OAuth consent for both partners' calendars; privacy considerations |
| **Smart proposal suggestions** | Suggests free time slots based on both calendars | HIGH | Complex scheduling algorithm; defer to v2 |
| **Recurring activity scheduling** | For weekly date nights, monthly traditions, etc. | MEDIUM | Add recurrence rules (RRULE format compatible with iCal/Google Calendar) |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| **Always-on push notifications for everything** | "I want to know immediately" mentality | Notification fatigue kills engagement; users disable all notifications | Batch non-urgent notifications; reserve immediate push for truly time-sensitive (proposals, cancellations) |
| **Automatic scheduling without proposal** | "Just pick a time for us" convenience | Removes autonomy; can schedule over existing plans; creates resentment | Require two-step proposal/acceptance flow |
| **Multiple calendar integrations (Google, Apple, Outlook, etc.)** | "Everyone uses different calendars" | Complex OAuth flows; maintenance burden; 80% use Google Calendar on Android | Focus on Google Calendar only for v1; defer Apple/Outlook to v2 based on demand |
| **Granular notification preferences per notification type** | "I want control over every notification" | Decision fatigue; complex settings UI; users rarely configure correctly | Two-level system: immediate (proposals, cancellations) vs batched (everything else); no granular controls in v1 |
| **Reminder notifications before activity** | "Don't forget we have plans" | Couples already communicate; adds noise; Google Calendar already does this | Let users rely on calendar app reminders; don't duplicate functionality |
| **Calendar write-back for every status change** | "Keep calendar perfectly in sync" | API rate limits; sync conflicts; complexity | Only write to calendar on "scheduled" status; remove on "done" or "cancelled" |
| **In-app calendar view** | "Show me my whole schedule here" | Reinventing Google Calendar; scope creep; maintenance burden | Deep link to calendar app; show conflict warnings inline during proposal |
| **Scheduling window (e.g., "sometime this weekend")** | "We don't need exact times" | Ambiguous; doesn't actually schedule; creates follow-up coordination burden | Require specific date/time; reduces friction more than flexible windows |

## Feature Dependencies

```
Schedule Proposal
    └──requires──> Activity in "Ready to Schedule" state
    └──requires──> Date/time picker UI
    └──enhances──> Calendar conflict detection (optional but valuable)

Calendar Integration (Write)
    └──requires──> OAuth 2.0 authentication
    └──requires──> Google Calendar API access
    └──requires──> Activity scheduled with date/time

Calendar Integration (Read for conflicts)
    └──requires──> Calendar Integration (Write) setup
    └──enhances──> Schedule Proposal

Immediate Notifications
    └──requires──> Web Push API setup or polling mechanism
    └──requires──> Service Worker (for PWA)
    └──triggers on──> Schedule Proposal
    └──triggers on──> Proposal Response (accept/decline)
    └──triggers on──> Schedule Cancellation

Batch Notifications
    └──requires──> Notification queue system
    └──requires──> Background job scheduler
    └──triggers on──> New activities to score
    └──triggers on──> Activities ready to schedule

Auto-completion
    └──requires──> Background job scheduler
    └──requires──> Scheduled activities with start/end time
    └──triggers──> Activity status change to "Done"

Countdown Widget
    └──requires──> Scheduled activities with date/time
    └──requires──> Real-time clock/timer component
```

### Dependency Notes

- **Schedule Proposal requires Ready to Schedule state:** Activities must be scored by both partners before scheduling
- **Calendar Write requires OAuth:** User must grant permission; handle OAuth flow and token refresh
- **Conflict Detection enhances Proposal:** Optional but significantly improves UX; prevents double-booking
- **Immediate Notifications require Web Push API:** PWA service worker needed; fallback to polling if push not supported
- **Batch Notifications require Queue System:** Background job to collect and send daily batches
- **Auto-completion requires Background Job:** Cron-like scheduler to check for passed scheduled times

## MVP Definition

### Launch With (v1)

Minimum viable product — what's needed to validate the concept.

- [x] **Propose schedule with date/time** — Core functionality; turns ideas into plans
- [x] **Accept/decline proposal** — Mutual consent for couples; prevents unilateral scheduling
- [x] **View scheduled activities list** — Users need to see upcoming plans
- [x] **Cancel scheduled activity** — Plans change; must support cancellation
- [x] **Google Calendar write integration** — Adds scheduled activities to personal calendar
- [x] **Immediate notification on proposal** — Time-sensitive; user needs to respond
- [x] **Proposal expiration** — Prevents stale proposals from cluttering
- [x] **Auto-complete when scheduled time passes** — Reduces manual "mark done" friction
- [x] **Countdown widget to next activity** — Motivating; builds anticipation

### Add After Validation (v1.x)

Features to add once core is working.

- [ ] **Conflict detection** — Add once OAuth flow is stable; significantly improves UX
- [ ] **Batch notifications for non-urgent items** — Add once immediate notifications are working
- [ ] **Reschedule proposal** — Add once basic proposal flow is validated
- [ ] **Duration-based auto-completion** — Add once activities have duration estimates populated
- [ ] **Sync completion back to calendar** — Add once auto-completion is working

### Future Consideration (v2+)

Features to defer until product-market fit is established.

- [ ] **Read partner's calendar for conflicts** — Privacy concerns; complex OAuth; defer until requested
- [ ] **Smart proposal suggestions** — Complex algorithm; defer until scheduling is frictionless
- [ ] **Recurring activity scheduling** — Niche use case; add when users request it
- [ ] **Multiple calendar integrations** — Apple Calendar, Outlook; defer until Google Calendar is stable
- [ ] **Granular notification preferences** — Defer until users complain about notification volume

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Propose schedule with date/time | HIGH | LOW | P1 |
| Accept/decline proposal | HIGH | LOW | P1 |
| View scheduled activities list | HIGH | LOW | P1 |
| Cancel scheduled activity | HIGH | LOW | P1 |
| Google Calendar write integration | HIGH | MEDIUM | P1 |
| Immediate notification on proposal | HIGH | MEDIUM | P1 |
| Proposal expiration | MEDIUM | LOW | P1 |
| Auto-complete when scheduled time passes | HIGH | LOW | P1 |
| Countdown widget to next activity | MEDIUM | LOW | P1 |
| Conflict detection | HIGH | MEDIUM | P2 |
| Batch notifications | MEDIUM | MEDIUM | P2 |
| Reschedule proposal | MEDIUM | MEDIUM | P2 |
| Duration-based auto-completion | LOW | LOW | P2 |
| Sync completion back to calendar | LOW | LOW | P2 |
| Read partner's calendar for conflicts | MEDIUM | HIGH | P3 |
| Smart proposal suggestions | LOW | HIGH | P3 |
| Recurring activity scheduling | LOW | MEDIUM | P3 |

**Priority key:**
- P1: Must have for launch — Core scheduling loop
- P2: Should have, add when possible — UX enhancements
- P3: Nice to have, future consideration — Complex or niche

## Couples-Specific Patterns

### Proposal Flow Best Practices

**Two-step proposal/acceptance:**
- Person A proposes date/time for activity
- Person B receives immediate notification with details
- Person B accepts or declines
- On accept: adds to both calendars, moves to "Scheduled"
- On decline: returns to "Ready to Schedule", proposer can try again

**Why this works for couples:**
- Respects autonomy (no unilateral scheduling)
- Clear communication (explicit accept/decline)
- Reduces conflict (both see proposal before calendar commit)
- Audit trail (who proposed, when, who accepted)

### Calendar Integration Patterns

**Read + Write Access:**
- **Write:** Add events when activity scheduled
- **Read:** Check for conflicts before proposing (optional but valuable)
- **Update:** Mark as complete or delete when done/cancelled

**Conflict Detection Levels:**
1. **None:** Just write to calendar (simplest)
2. **Proposer only:** Check proposer's calendar for conflicts
3. **Both partners:** Check both calendars (requires both OAuth consents)

**Recommendation for Tandem:** Start with level 1 (write only), add level 2 (proposer conflicts) in v1.x, defer level 3 until requested.

### Notification Strategy

**Immediate (push or in-app):**
- Schedule proposal received: "Alex proposed 'Dinner at Thai Place' for Friday 6 PM. Accept?"
- Proposal accepted: "Jamie accepted 'Dinner at Thai Place' for Friday 6 PM"
- Proposal declined: "Jamie declined 'Dinner at Thai Place'. Try another time?"
- Schedule cancelled: "Alex cancelled 'Dinner at Thai Place' scheduled for Friday 6 PM"

**Batched (once daily):**
- New ideas to score: "3 new activity ideas to score"
- Activities ready to schedule: "5 activities are ready to schedule"

**Anti-patterns to avoid:**
- Reminder before activity (Google Calendar does this; don't duplicate)
- Notifications for every status change (too noisy)
- Notifications without clear action (what should user do?)

### Cancellation Patterns

**Either partner can cancel:**
- No "cancellation approval" required
- Immediate notification to partner
- Activity returns to "Ready to Schedule" (not deleted)
- Audit trail shows who cancelled and when

**Rationale:**
- Plans change; forcing approval adds friction
- Trust-based approach for couples
- Activity preservation allows easy rescheduling

## Implementation Considerations

### Google Calendar API

**OAuth 2.0 Flow:**
1. User clicks "Connect Google Calendar"
2. Redirect to Google OAuth consent screen
3. Request scopes: `calendar.events` (read/write)
4. Store refresh token in database (encrypted)
5. Use access token for API calls (refresh as needed)

**API Calls:**
- `POST /calendars/{calendarId}/events` — Add scheduled activity
- `GET /calendars/{calendarId}/events?timeMin&timeMax` — Check conflicts
- `PATCH /calendars/{calendarId}/events/{eventId}` — Update event
- `DELETE /calendars/{calendarId}/events/{eventId}` — Remove cancelled activity

**Rate Limits:**
- Google Calendar API: 1,000,000 queries/day (more than sufficient)
- Consider caching calendar data for conflict detection

### Web Push Notifications (PWA)

**Setup Requirements:**
1. Service worker registered (required for PWA)
2. VAPID keys generated for server
3. User grants notification permission
4. Subscribe to push service, store subscription in DB

**Push Flow:**
1. Server event triggers notification (e.g., proposal created)
2. Server sends push message to subscription endpoint
3. Service worker receives push, displays notification
4. User clicks notification, app opens to relevant view

**Fallback:**
- If push not supported or permission denied, use in-app polling
- Check for new notifications every 30-60 seconds when app is open

### Auto-completion Job

**Background Job (cron-like):**
- Run every 5-15 minutes
- Query: `SELECT * FROM activities WHERE status = 'scheduled' AND end_time < NOW()`
- For each: Update status to 'done', emit real-time event, optionally update calendar

**Considerations:**
- Use activity duration if available: `end_time = start_time + duration`
- If no duration, assume 2 hours or require manual completion
- Emit Socket.io event for real-time UI update

### Proposal Expiration Job

**Background Job (cron-like):**
- Run every hour
- Query: `SELECT * FROM schedule_proposals WHERE status = 'pending' AND proposed_time < NOW()`
- For each: Update status to 'expired', notify proposer

**Expiration Rules:**
- Proposal expires if proposed time passes without acceptance
- Notify proposer: "Your proposal for [activity] expired. Try another time?"
- Activity returns to "Ready to Schedule"

## Competitor Feature Analysis

| Feature | Google Calendar | Cozi (Family) | Raft (Couples) | Tandem Approach |
|---------|-----------------|---------------|----------------|-----------------|
| **Scheduling** | Individual events | Shared family calendar | Shared couple calendar | Activity-first; schedule from agreed activities |
| **Proposal Flow** | N/A (instant add) | Instant add to shared | Proposal/acceptance | Proposal/acceptance (respects autonomy) |
| **Conflict Detection** | Shows conflicts after adding | No | No | Optional; check before proposal |
| **Notifications** | Reminders only | Many; often too noisy | Push for all changes | Batched for low-priority, immediate for time-sensitive |
| **Auto-completion** | N/A | Manual | Manual | Auto-complete when time passes |
| **Calendar Integration** | N/A (is calendar) | One-way export | Google Calendar sync | Two-way: write scheduled, remove completed |

**Key Differentiators for Tandem:**
1. **Activity-first scheduling:** Schedule from curated, scored activities (not generic calendar events)
2. **Proposal flow:** Prevents unilateral scheduling; couples-specific
3. **Auto-completion:** Reduces manual tracking; activity naturally progresses through lifecycle
4. **Smart notification batching:** Reduces fatigue while maintaining responsiveness

## Risk Assessment

### High Risk

**Notification Fatigue:**
- **Risk:** Too many notifications → users disable all notifications
- **Mitigation:** Strict batching for non-urgent; only immediate for proposals/cancellations
- **Detection:** Track notification disable rate; user feedback

**OAuth Complexity:**
- **Risk:** Users struggle with Google OAuth flow; token refresh failures
- **Mitigation:** Clear onboarding; fallback to manual calendar entry; robust token refresh
- **Detection:** Track OAuth completion rate; monitor token refresh errors

### Medium Risk

**Calendar Sync Conflicts:**
- **Risk:** User manually edits/deletes calendar event; app out of sync
- **Mitigation:** Periodically check calendar for changes; graceful degradation if event missing
- **Detection:** Monitor calendar API errors; user reports of sync issues

**Proposal Expiration UX:**
- **Risk:** Users confused when proposals expire; unclear how to re-propose
- **Mitigation:** Clear expiration notification with re-propose CTA; simple one-tap re-propose
- **Detection:** User feedback; track re-proposal rate after expiration

### Low Risk

**Time Zone Handling:**
- **Risk:** Couples in different time zones (temporarily) see wrong times
- **Mitigation:** Store all times in UTC; display in user's local time zone
- **Detection:** User reports; automated testing across time zones

**Background Job Reliability:**
- **Risk:** Auto-completion or expiration jobs fail; activities stuck in wrong state
- **Mitigation:** Job monitoring/alerting; manual override UI for stuck activities
- **Detection:** Monitor job execution; track activities in scheduled state longer than expected

## Open Questions for Implementation

1. **Calendar per user or shared calendar?**
   - **Option A:** Each user connects their own Google Calendar; scheduled activities added to both
   - **Option B:** Create shared "Tandem" calendar; both users grant access
   - **Recommendation:** Option A (per-user calendars) — more flexible; users may want separate calendars

2. **Notification delivery mechanism?**
   - **Option A:** Web Push API (standard PWA approach)
   - **Option B:** Polling (simpler but less instant)
   - **Option C:** Hybrid (push with polling fallback)
   - **Recommendation:** Option C (hybrid) — best UX with graceful degradation

3. **Conflict detection scope?**
   - **Option A:** No conflict detection (simplest)
   - **Option B:** Check proposer's calendar only
   - **Option C:** Check both partners' calendars
   - **Recommendation:** Start with A, add B in v1.x, defer C until requested

4. **Proposal expiration time?**
   - **Option A:** Expire when proposed time passes
   - **Option B:** Expire after X days without response
   - **Option C:** Both (expire if time passes OR X days)
   - **Recommendation:** Option A (time-based) — natural and clear

5. **Reschedule vs cancel + re-propose?**
   - **Option A:** Reschedule keeps history, updates proposal
   - **Option B:** Cancel returns to ready-to-schedule; user proposes again
   - **Recommendation:** Start with B (simpler), add A if users request it

## Sources

**Knowledge Base:**
- Google Calendar API v3 reference documentation
- Web Push API specification (W3C)
- PWA best practices (Google Developers)
- General knowledge of activity planning app patterns (Cozi, TimeTree, Raft)
- Notification UX best practices (Apple HIG, Material Design)

**Confidence Level:**
- **Scheduling patterns:** HIGH (standard across apps)
- **Calendar integration:** HIGH (Google Calendar API is well-documented)
- **Notification strategy:** HIGH (established UX patterns)
- **Couples-specific behavior:** MEDIUM (based on analysis of Raft, Cozi, and general couples app patterns)

---
*Feature research for: Tandem Scheduling & Calendar Integration*
*Researched: 2024-12-19*
