# Phase 3: Calendar Sync & Conflicts - Context

**Gathered:** 2026-03-31
**Status:** Ready for planning

<domain>
## Phase Boundary

Bidirectional sync between confirmed Tandem schedules and Google Calendar events in both partners' calendars, conflict detection with soft warnings at proposal time, calendar event lifecycle management (create/update/delete), and tracking of event IDs for proper sync.

</domain>

<decisions>
## Implementation Decisions

### Event Sync Timing
- **D-01:** Calendar events created immediately when schedule is confirmed (partner accepts)
- **D-02:** Events created in both partners' Google Calendars simultaneously
- **D-03:** Calendar events deleted immediately when schedule is cancelled
- **D-04:** Sync happens automatically without user intervention

### Event Content
- **D-05:** Calendar event title is just the activity title (minimal, clean)
- **D-06:** Calendar event description contains activity description/notes field
- **D-07:** Calendar events include location if the activity has one
- **D-08:** Event duration uses activity duration if set, otherwise defaults to 1 hour
- **D-09:** Event timezone uses explicit timezone format (from Phase 1 decision)

### Conflict Detection
- **D-10:** System checks for conflicts when user proposes a schedule (before sending to partner)
- **D-11:** Conflicts presented as soft warning: "You have 2 events at this time. Continue?"
- **D-12:** Only proposer's calendar is checked for conflicts (their decision to manage)
- **D-13:** User can override conflicts and continue with proposal

### Event Lifecycle
- **D-14:** When activity marked "Done", calendar event title updated to "[Activity title] - Done"
- **D-15:** When activity archived, calendar events left unchanged (historical record)
- **D-16:** Google Calendar event IDs stored in database per activity/partner combination
- **D-17:** Event ID tracking enables proper updates and deletes

### Agent's Discretion
- Database schema for storing event IDs (per-partner or per-activity)
- Conflict detection time window (exact overlap vs buffer time)
- Error handling when calendar API calls fail
- Retry logic for failed sync operations
- Whether to show conflict event titles to user

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` §Calendar Integration — Requirements CAL-03, CAL-04, CAL-05, CAL-06, CAL-08

### Prior Context
- `.planning/phases/01-calendar-integration-foundation/01-CONTEXT.md` — OAuth token management, timezone handling
- `.planning/phases/02-core-scheduling-countdown/02-CONTEXT.md` — Schedule confirmation flow, status transitions

### Existing Code
- `backend/src/services/calendarService.js` — Calendar API wrapper with createCalendarEvent and deleteCalendarEvent functions

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **calendarService.js**: Already has createCalendarEvent() and placeholder for deleteCalendarEvent()
- **Google Calendar API**: Version v3 with OAuth2 client setup
- **Activity database schema**: Can add event_id fields for tracking
- **Token management**: Auto-refreshing OAuth tokens from Phase 1

### Established Patterns
- **Immediate operations**: Existing pattern of immediate Socket.io sync aligns with immediate calendar sync
- **Error handling**: Existing async/await patterns with error catching
- **Database migrations**: PostgreSQL migration system for schema changes

### Integration Points
- scheduleService.js triggers calendar sync when schedule confirmed
- Activity model needs event_id fields (one per partner: event_id_partner1, event_id_partner2)
- Conflict check happens in schedule proposal endpoint before creating proposal
- Calendar event updates triggered when activity status changes to "Done"

</code_context>

<specifics>
## Specific Ideas

- Calendar sync should be invisible and automatic (user doesn't think about it)
- Conflict warnings should be helpful but not blocking (trust the user)
- Event IDs must be stored reliably to enable future updates/deletes
- Both partners' calendars must have the event (shared experience)
- Historical events stay in calendar even after activity archived (memory keeper)

</specifics>

<deferred>
## Deferred Ideas

- Checking partner's calendar for conflicts (requires reading their calendar, privacy concern)
- Automatic rescheduling suggestions based on free time
- Two-way sync (calendar changes reflected in Tandem) — too complex for v1

</deferred>

---

*Phase: 03-calendar-sync-conflicts*
*Context gathered: 2026-03-31*
