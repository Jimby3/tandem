# Phase 2: Core Scheduling & Countdown

## Phase Goal
Users can propose, accept, and manage schedules with visual countdown to next activity

## Requirements Covered
- SCHED-01: User can propose a schedule for an activity with specific date/time
- SCHED-02: Partner receives immediate notification of schedule proposal
- SCHED-03: Partner can accept or decline the proposed schedule
- SCHED-04: When both partners accept, activity moves to "Scheduled" status
- SCHED-05: Either partner can cancel a scheduled activity (returns to "Ready to Schedule")
- SCHED-06: Schedule proposal expires when proposed time passes without acceptance
- SCHED-07: User can reschedule (new proposal with activity reference)
- COUNT-01: Home page displays countdown timer to next scheduled activity
- COUNT-02: Countdown shows activity title and time remaining
- COUNT-03: Countdown updates in real-time
- COUNT-04: If no scheduled activities, shows friendly empty state

## Decisions

### Proposal Flow
**Decision:** Two-step proposal/acceptance (not instant scheduling). Proposer picks activity + date/time, sends to partner, partner accepts/declines from Requests tab.
**Rationale:** Spec requires autonomy for both partners. Instant scheduling feels unilateral. Two-step respects partner's calendar.
**Impact:** Activities enter "Proposed" state before "Scheduled", both partners must confirm

### Proposal State Machine
**Decision:** Activity statuses: Ready to Schedule → Proposed → Scheduled → Done
- Proposed = one partner proposed, awaiting other's response
- Scheduled = both accepted, locked in
- Cancelled = either partner cancels, returns to Ready to Schedule
**Rationale:** Clear state transitions, no ambiguity about who's waiting for whom
**Impact:** UI can show different actions per state (propose vs accept vs cancel)

### Proposal Expiration
**Decision:** Background cron job checks proposals every 15 minutes, expires any where proposed_time < now AND status = 'Proposed'
**Rationale:** Prevents stale proposals from cluttering Requests tab. 15-minute granularity balances timeliness vs resource usage.
**Impact:** Proposals auto-expire, partner doesn't see expired options

### Reschedule vs Cancel+Repropose
**Decision:** "Reschedule" button creates new proposal with same activity_id, old proposal is cancelled
**Rationale:** Preserves UX continuity (user sees it as same activity), simpler than editing proposals
**Impact:** Reschedule shows in Requests as new proposal, old one disappears

### Countdown Widget Display
**Decision:** Show on home page above activity tabs, format: "[Activity Title] in [X days Y hours]" or "[Activity Title] in [X hours Y minutes]" if <24hrs
**Rationale:** Most prominent placement for next scheduled event. Natural language duration easier to parse than timestamp.
**Impact:** Always visible, updates every minute via React state

### Countdown Real-Time Updates
**Decision:** useEffect with setInterval (60 second refresh), recalculates time remaining from scheduled_time
**Rationale:** Simple, works in single-page app, 60s granularity sufficient (not showing seconds)
**Impact:** Countdown ticks down without page refresh

### Empty State When No Scheduled Activities
**Decision:** Show friendly message: "No activities scheduled yet. Ready to make plans?" with CTA button to view Ready to Schedule activities
**Rationale:** Empty states guide next action. CTA reduces friction to first schedule.
**Impact:** New users understand next step

### Date/Time Picker UX
**Decision:** Use native HTML datetime-local input (mobile-optimized), fallback to text input with validation
**Rationale:** Native pickers on mobile are excellent, no library needed. Graceful degradation for older browsers.
**Impact:** Works great on iPhone/Android, simple implementation

### Proposal Notification Delivery
**Decision:** Create notification record in database when proposal created, Socket.io broadcasts to partner immediately, in-app Requests tab shows pending proposals as fallback
**Rationale:** Multi-channel approach (real-time + in-app fallback) ensures partner sees proposal even if push fails
**Impact:** Partner notified instantly if online, sees in Requests tab when they return

## Implementation Notes

### Existing Infrastructure
- `backend/src/services/scheduleService.js` already has propose/confirm/cancel logic
- Socket.io already configured for real-time events
- Just needs UI components and state machine validation

### New Components
- **Frontend:**
  - Schedule proposal modal (date/time picker + activity selector)
  - Requests tab section for pending proposals
  - Countdown widget component
  - Accept/decline buttons in proposal cards
- **Backend:**
  - Proposal expiration cron job (runs every 15 minutes)
  - State transition validation (enforce valid state changes)

### Database Schema Updates
```sql
ALTER TABLE scheduled_activities ADD COLUMN status TEXT CHECK (status IN ('Proposed', 'Scheduled', 'Cancelled'));
ALTER TABLE scheduled_activities ADD COLUMN proposed_by_user_id INTEGER REFERENCES users(id);
ALTER TABLE scheduled_activities ADD COLUMN proposed_at TIMESTAMPTZ;
```

### Success Criteria Checklist
- [ ] User can propose a schedule for an activity with specific date/time
- [ ] Partner receives immediate notification of the schedule proposal
- [ ] Partner can accept or decline the proposed schedule from the Requests tab
- [ ] When both partners accept, activity moves to "Scheduled" status
- [ ] Either partner can cancel a scheduled activity (returns to "Ready to Schedule")
- [ ] Home page displays countdown timer showing time remaining until next scheduled activity
- [ ] Schedule proposal expires automatically when proposed time passes without acceptance

## Out of Scope
- Smart scheduling suggestions (v2 - requires calendar analysis)
- Recurring schedules (v2 - RRULE complexity)
- Editing proposals (just cancel and repropose)
- Multiple proposals per activity (one active proposal at a time)

## Risks & Mitigations
- **Risk:** Race condition where both partners propose same activity simultaneously
  - **Mitigation:** Database constraint: one active proposal per activity_id. Second proposal fails with "Already proposed by partner"
- **Risk:** Countdown widget performance (re-renders too often)
  - **Mitigation:** Memoize calculation, update only when minutes change (not every render)
- **Risk:** User proposes time in past accidentally
  - **Mitigation:** Frontend validation: proposed_time must be > now, show error "Can't schedule in the past"

## References
- Research: `.planning/research/FEATURES.md` (proposal/acceptance patterns from couples apps)
- Spec: `docs/superpowers/specs/2026-03-29-tandem-design.md` (Scheduling & Confirmation section)
- Existing code: `backend/src/services/scheduleService.js`
