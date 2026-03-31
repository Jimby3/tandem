# Phase 3: Calendar Sync & Conflicts

## Phase Goal
Scheduled activities sync bidirectionally with Google Calendar and warn of conflicts

## Requirements Covered
- CAL-03: When schedule is confirmed, event is created in both partners' Google Calendars
- CAL-04: When schedule is cancelled, calendar event is deleted
- CAL-05: Calendar event includes activity title, description, and location
- CAL-06: System checks for calendar conflicts before confirming schedule (soft warning)
- CAL-08: When activity is marked "Done", calendar event is updated or deleted

## Decisions

### Calendar Sync Triggers
**Decision:** Sync on state transitions:
- Scheduled (both accepted) → Create calendar event for both users
- Cancelled → Delete calendar event from both calendars
- Marked Done → Delete calendar event
**Rationale:** State-driven sync is predictable, easy to reason about, covers all cases
**Impact:** Calendar stays in sync with app state automatically

### Event Creation Strategy
**Decision:** Create separate events in each partner's calendar (not shared event), store both calendar_event_ids in database
**Rationale:** Separate events avoid Google Calendar sharing complexity. Each partner owns their event, can edit/delete in Google without breaking the other.
**Impact:** Two calendar events per scheduled activity, deleted independently

### Calendar Event Format
**Decision:** 
- Title: Activity title
- Description: Activity description + "Scheduled via Tandem" footer
- Location: Activity address (if provided)
- Start: scheduled_time (converted to user's timezone)
- End: scheduled_time + duration_minutes (or +2 hours if no duration)
**Rationale:** Maps naturally to activity data. Footer identifies source. Default 2-hour blocks if duration unknown.
**Impact:** Calendar events look professional, contain all context

### Conflict Detection Implementation
**Decision:** Query Google Calendar for events in [proposed_start - 15min, proposed_end + 15min] window, show soft warning: "You have X events around this time. Still want to schedule?"
**Rationale:** 15-minute buffer catches back-to-back conflicts. Soft warning (not blocking) respects user agency—they know their calendar better than we do.
**Impact:** User sees conflicts before confirming, can adjust or proceed anyway

### Conflict Detection Timing
**Decision:** Check conflicts when partner accepts proposal (not when proposed), only check accepting partner's calendar
**Rationale:** Proposer already knows their calendar. Only accepting partner needs conflict check. Checking at acceptance time (not proposal) avoids stale data.
**Impact:** Partner sees "Conflicts detected" warning when accepting, can decline and suggest new time

### Sync Failure Handling
**Decision:** Best-effort sync. If calendar API fails (network, auth, quota), log error, show Settings banner: "Calendar sync failed. Check connection?", but schedule still succeeds
**Rationale:** Calendar integration is enhancement, not blocker. Scheduling must work even if Google API is down.
**Impact:** Core scheduling remains reliable, degraded experience on calendar side

### Event ID Storage
**Decision:** Add `calendar_event_id_user1` and `calendar_event_id_user2` columns to `scheduled_activities` table
**Rationale:** Need both IDs to delete events later. Storing in schedule record keeps data together.
**Impact:** Can delete calendar events when schedule cancelled, even if one partner disconnects calendar

### Done State Handling
**Decision:** When activity marked Done, delete calendar events immediately (not update to "completed")
**Rationale:** Past events clutter calendar. Deleting is cleaner than marking complete. User can see history in Tandem app.
**Impact:** Calendar stays clean, only shows future schedules

## Implementation Notes

### Existing Infrastructure
- `backend/src/services/calendarService.js` has event CRUD methods
- Token storage from Phase 1 provides authenticated calendar access
- Just needs sync coordinator and conflict detection

### New Components
- **Calendar Sync Coordinator:**
  - Extend `scheduleService.js` with calendar sync hooks
  - Call `calendarService.createEvent()` on confirmation
  - Call `calendarService.deleteEvent()` on cancellation/completion
- **Conflict Detector:**
  - New endpoint `GET /schedule/:id/conflicts`
  - Queries Google Calendar Events API with timeMin/timeMax
  - Returns conflict count and event titles
- **UI Enhancements:**
  - Conflict warning dialog on proposal acceptance
  - Settings banner for sync failures
  - Loading states during calendar operations

### Database Schema Updates
```sql
ALTER TABLE scheduled_activities ADD COLUMN calendar_event_id_user1 TEXT;
ALTER TABLE scheduled_activities ADD COLUMN calendar_event_id_user2 TEXT;
ALTER TABLE scheduled_activities ADD COLUMN last_synced_at TIMESTAMPTZ;
```

### Success Criteria Checklist
- [ ] When schedule is confirmed, event appears in both partners' Google Calendars
- [ ] When schedule is cancelled, calendar event is deleted from both calendars
- [ ] Calendar event includes activity title, description, location, and correct time
- [ ] User receives soft warning if proposed time conflicts with existing calendar events
- [ ] When activity is marked "Done", calendar event is updated or deleted

## Out of Scope
- Reading partner's calendar for conflicts (v2 - dual consent required)
- Syncing activity edits back to calendar (one-way sync for v1)
- Smart rescheduling based on calendar gaps (v2 - complex algorithm)
- Handling Google Calendar webhook notifications (polling sufficient)

## Risks & Mitigations
- **Risk:** Calendar API quota limits (10,000 requests/day per project)
  - **Mitigation:** Cache calendar data for 5 minutes, batch operations, use exponential backoff on 429 errors
- **Risk:** User edits event in Google Calendar, app doesn't know
  - **Mitigation:** Document this as known limitation. Event lives in calendar but app shows schedule. v2 can add webhook sync.
- **Risk:** Timezone conversion bugs (event appears at wrong time)
  - **Mitigation:** Use `date-fns-tz` for timezone-aware conversions, test with multiple timezones, store timezone alongside timestamps
- **Risk:** Both partners' calendar API calls fail halfway (one succeeds, one fails)
  - **Mitigation:** Not atomic (too complex). Show partial sync warning: "Calendar synced for [partner name] only. Retry?"

## References
- Research: `.planning/research/ARCHITECTURE.md` (calendar sync patterns)
- Research: `.planning/research/PITFALLS.md` (timezone handling, API error handling)
- Existing code: `backend/src/services/calendarService.js`
- Google Calendar API docs: https://developers.google.com/calendar/api
