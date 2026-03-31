# Phase 4: Auto-Completion & Lifecycle

## Phase Goal
Activities automatically complete when scheduled time passes with grace period

## Requirements Covered
- SCHED-08: Activity auto-completes when scheduled time passes
- SCHED-09: If activity has duration estimate, end time is auto-calculated

## Decisions

### Auto-Completion Timing
**Decision:** Background cron job runs every 10 minutes, checks for scheduled activities where `scheduled_end_time <= now - grace_period`, moves them to "Done" status
**Rationale:** 10-minute granularity balances timeliness vs server load. Grace period prevents premature completion if running late.
**Impact:** Activities complete automatically without manual intervention

### Grace Period Duration
**Decision:** 15-minute grace period after scheduled end time before auto-completion
**Rationale:** Real life isn't perfectly punctual. 15 minutes handles "running a bit late" without cluttering "Scheduled" list too long.
**Impact:** Activity stays "Scheduled" for 15 minutes after end time, then auto-completes

### Duration Calculation
**Decision:** 
- If activity has `duration_minutes`: end_time = start_time + duration_minutes
- If no duration: end_time = start_time + 120 minutes (default 2 hours)
**Rationale:** User-provided duration is accurate. 2-hour default covers typical date duration (dinner, movie, activity).
**Impact:** Auto-completion timing matches actual activity length

### Manual Completion Override
**Decision:** User can manually mark activity "Done" anytime after scheduled start time (not before)
**Rationale:** Sometimes activities finish early or get cut short. Allow manual override, but not before start time (prevents accidental clicks).
**Impact:** User control retained, auto-completion is fallback

### Completion Notification
**Decision:** When activity auto-completes, create notification for both partners: "[Activity] just completed! How was it?" with link to activity detail
**Rationale:** Gentle prompt to reflect on completed activity, add notes, or mark favorite. Not intrusive (batched, not immediate).
**Impact:** Partners reminded to capture memories after activities

### State Transition Rules
**Decision:** Valid transitions:
- Scheduled → Done (auto or manual)
- Done → Archived (user action)
- Done → Ready to Schedule (if repeatable activity, user wants to reschedule)
Invalid: Done → Scheduled (can't un-complete)
**Rationale:** State machine prevents invalid transitions, keeps data clean
**Impact:** UI hides invalid actions (no "Schedule" button on Done activities)

### Repeatable Activities
**Decision:** Activities marked "Done" stay in Done list but can be "scheduled again" (creates new schedule proposal for same activity)
**Rationale:** Date night, favorite restaurant, etc. are repeatable. Keep history, allow re-scheduling without recreating activity.
**Impact:** Done activities have "Schedule Again" button, preserves history

## Implementation Notes

### Existing Infrastructure
- Cron job system already exists (checks every 60s for various tasks)
- scheduleService.js has state transition methods
- Just needs auto-completion logic and grace period handling

### New Components
- **Auto-Completion Cron Job:**
  - Query: `SELECT * FROM scheduled_activities WHERE status = 'Scheduled' AND scheduled_end_time <= NOW() - INTERVAL '15 minutes'`
  - For each: call `scheduleService.completeActivity(activityId, { auto: true })`
  - Create completion notifications
- **Duration Calculator:**
  - Helper function: `calculateEndTime(startTime, durationMinutes)`
  - Used when creating schedule proposals
  - Stored in `scheduled_end_time` column
- **UI Enhancements:**
  - "Mark Done" button on scheduled activities (only after start time)
  - "Schedule Again" button on completed activities
  - Grace period indicator: "Completes automatically in X minutes" on active scheduled activities

### Database Schema Updates
```sql
ALTER TABLE scheduled_activities ADD COLUMN scheduled_end_time TIMESTAMPTZ;
ALTER TABLE scheduled_activities ADD COLUMN completed_at TIMESTAMPTZ;
ALTER TABLE scheduled_activities ADD COLUMN auto_completed BOOLEAN DEFAULT FALSE;
```

### Success Criteria Checklist
- [ ] Activity auto-completes when scheduled end time passes plus grace period
- [ ] If activity has duration estimate, end time is calculated automatically
- [ ] User can manually mark activity "Done" anytime after scheduled start time
- [ ] Both partners receive notification when activity auto-completes

## Out of Scope
- Predictive completion based on location (GPS tracking - v2 privacy concern)
- Asking for feedback/rating after completion (v2 - activity rating system)
- Recurring schedules (weekly, monthly) - v2 complexity

## Risks & Mitigations
- **Risk:** Cron job fails, activities don't auto-complete
  - **Mitigation:** Log cron execution, monitor cron health, alert if no executions for >30 minutes
- **Risk:** Grace period too short, activities complete while still happening
  - **Mitigation:** 15 minutes is conservative. Make configurable in settings if users complain.
- **Risk:** Duration estimates wildly inaccurate (user enters 30 min, activity takes 3 hours)
  - **Mitigation:** Manual completion override available. Future: learn from actual completion times.
- **Risk:** Clock skew between server and client causes confusion
  - **Mitigation:** Server time is source of truth, all comparisons server-side, client displays relative ("in 45 minutes")

## References
- Research: `.planning/research/FEATURES.md` (auto-completion patterns)
- Spec: `docs/superpowers/specs/2026-03-29-tandem-design.md` (Auto-Completion section)
- Existing code: `backend/src/services/scheduleService.js`
