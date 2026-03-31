# Requirements: Tandem

**Defined:** 2026-03-31
**Core Value:** Quickly agree on activities to do together without the "what do you want to do?" loop that kills spontaneity.

## v1 Requirements

Requirements for completing the scheduling, calendar, and notification milestone.

### Scheduling

- [ ] **SCHED-01**: User can propose a schedule for an activity with specific date/time
- [ ] **SCHED-02**: Partner receives immediate notification of schedule proposal
- [ ] **SCHED-03**: Partner can accept or decline the proposed schedule
- [ ] **SCHED-04**: When both partners accept, activity moves to "Scheduled" status
- [ ] **SCHED-05**: Either partner can cancel a scheduled activity (returns to "Ready to Schedule")
- [ ] **SCHED-06**: Schedule proposal expires when proposed time passes without acceptance
- [ ] **SCHED-07**: User can reschedule (new proposal with activity reference)
- [ ] **SCHED-08**: Activity auto-completes when scheduled time passes
- [ ] **SCHED-09**: If activity has duration estimate, end time is auto-calculated

### Calendar Integration

- [ ] **CAL-01**: User can connect their Google Calendar via OAuth2
- [ ] **CAL-02**: OAuth tokens are securely stored in database with refresh capability
- [ ] **CAL-03**: When schedule is confirmed, event is created in both partners' Google Calendars
- [ ] **CAL-04**: When schedule is cancelled, calendar event is deleted
- [ ] **CAL-05**: Calendar event includes activity title, description, and location
- [ ] **CAL-06**: System checks for calendar conflicts before confirming schedule (soft warning)
- [ ] **CAL-07**: Access tokens auto-refresh when expired (transparent to user)
- [ ] **CAL-08**: When activity is marked "Done", calendar event is updated or deleted

### Notifications

- [ ] **NOTIF-01**: Partner receives immediate push notification for schedule proposals
- [ ] **NOTIF-02**: Partner receives immediate push notification for schedule cancellations
- [ ] **NOTIF-03**: Batched notifications for scoring requests (once daily)
- [ ] **NOTIF-04**: Batched notifications for new ideas (once daily)
- [ ] **NOTIF-05**: PWA push notifications work when app is installed
- [ ] **NOTIF-06**: In-app "Requests" tab shows all pending notifications as fallback
- [ ] **NOTIF-07**: Notification delivery failures don't block schedule acceptance
- [ ] **NOTIF-08**: Each notification is sent only once (no repeated alerts)

### Countdown Widget

- [ ] **COUNT-01**: Home page displays countdown timer to next scheduled activity
- [ ] **COUNT-02**: Countdown shows activity title and time remaining
- [ ] **COUNT-03**: Countdown updates in real-time
- [ ] **COUNT-04**: If no scheduled activities, shows friendly empty state

### Export & Backup

- [ ] **EXPORT-01**: User can export all activities as JSON from settings
- [ ] **EXPORT-02**: User can export all remember entries as JSON from settings
- [ ] **EXPORT-03**: Export includes complete activity history with dates
- [ ] **EXPORT-04**: One-click restore capability from exported JSON

### Testing

- [ ] **TEST-01**: Backend unit tests for scheduling service (propose, accept, cancel)
- [ ] **TEST-02**: Backend unit tests for calendar service (OAuth, event CRUD)
- [ ] **TEST-03**: Backend unit tests for notification service (batch, immediate)
- [ ] **TEST-04**: Backend integration tests for schedule workflow end-to-end
- [ ] **TEST-05**: Frontend tests for countdown widget
- [ ] **TEST-06**: Frontend tests for schedule proposal flow
- [ ] **TEST-07**: Test coverage for timezone handling (UTC storage, display conversion)

### PWA Enhancements

- [ ] **PWA-01**: Service worker supports offline-first activity viewing
- [ ] **PWA-02**: Changes made offline sync when connection returns
- [ ] **PWA-03**: Push notification permissions requested at appropriate time
- [ ] **PWA-04**: App manifest configured for installation
- [ ] **PWA-05**: Optimistic updates for scheduling actions

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Advanced Calendar

- **CAL-V2-01**: Read partner's calendar for conflict detection (requires dual OAuth consent)
- **CAL-V2-02**: Smart proposal suggestions based on free time slots
- **CAL-V2-03**: Recurring activity scheduling with RRULE format
- **CAL-V2-04**: Multiple calendar integrations (Apple Calendar, Outlook)

### Notifications

- **NOTIF-V2-01**: Granular notification preferences per notification type
- **NOTIF-V2-02**: Configurable batch timing (not just once daily)
- **NOTIF-V2-03**: Email notifications as alternative to push

### Photos

- **PHOTO-01**: Photo uploads attached to activities (not just links)
- **PHOTO-02**: Photo album view organized by activity
- **PHOTO-03**: Photo storage management (size limits, deletion)

### Desktop

- **DESK-01**: Desktop-specific UI layout (not just responsive mobile)
- **DESK-02**: Keyboard shortcuts for common actions
- **DESK-03**: Multi-pane views for desktop

### Social

- **SOCIAL-01**: Share activity details with external users (time, location)
- **SOCIAL-02**: Activity rating/review system (1-5 stars after completion)

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Cloud storage / multi-user system | Self-hosted only, privacy-first approach |
| Native mobile apps | PWA sufficient for couple's use case |
| Social sharing features | Private couple app, no external sharing in v1 |
| Analytics/usage tracking | No surveillance, just utility |
| Complex calendar integrations beyond Google | 80% use Google Calendar—focus there |
| In-app calendar view | Don't reinvent Google Calendar, deep link instead |
| Automatic scheduling without proposals | Removes autonomy, creates resentment |
| Always-on push for everything | Notification fatigue kills engagement |
| Photo uploads | Links only in v1 to avoid storage complexity |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| (To be populated by roadmapper) | | |

**Coverage:**
- v1 requirements: 32 total
- Mapped to phases: 0
- Unmapped: 32 ⚠️

---
*Requirements defined: 2026-03-31*
*Last updated: 2026-03-31 after initial definition*
