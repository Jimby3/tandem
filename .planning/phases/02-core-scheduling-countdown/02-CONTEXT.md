# Phase 2: Core Scheduling & Countdown - Context

**Gathered:** 2026-03-31
**Status:** Ready for planning

<domain>
## Phase Boundary

Schedule proposal/accept/cancel workflow with modal UI, live countdown widget on home page, real-time partner notifications via Socket.io and push, automatic proposal expiration, and activity status transitions through scheduling lifecycle.

</domain>

<decisions>
## Implementation Decisions

### Proposal UX
- **D-01:** Schedule proposal initiated from activity detail page (natural context)
- **D-02:** Date/time selection uses standard mobile date picker + time picker controls
- **D-03:** Scheduling form appears as modal/dialog over activity (focused flow)
- **D-04:** After proposing, activity shows "Proposed" status badge immediately

### Countdown Widget Design
- **D-05:** Countdown widget appears at top of Home page (high visibility)
- **D-06:** Countdown displays live timer format: "3 days, 5 hours, 23 minutes"
- **D-07:** Widget shows activity title + countdown time (minimal information)
- **D-08:** Widget hidden entirely when no scheduled activities exist

### Schedule States & Flow
- **D-09:** Proposer's acceptance is implicit — only partner needs to accept to confirm
- **D-10:** When partner declines proposal, activity returns to "Ready to Schedule" status
- **D-11:** Either partner can cancel scheduled activities (mutual trust)
- **D-12:** Proposal expires automatically when proposed time passes without acceptance
- **D-13:** Expired proposals return to "Ready to Schedule" status

### Notification Timing
- **D-14:** New proposals: immediate Socket.io update + batched push notification
- **D-15:** Cancellations: immediate Socket.io update + immediate push notification (time-sensitive)
- **D-16:** Accept/decline responses: immediate Socket.io update + immediate push notification
- **D-17:** All notifications also appear in Requests tab as fallback

### Agent's Discretion
- Exact countdown update frequency (every second vs every minute)
- Countdown widget visual styling (color scheme, size, animations)
- Modal design and animation for scheduling form
- Status badge colors and icons
- Proposal expiration check frequency (every minute vs on page load)

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Requirements
- `.planning/REQUIREMENTS.md` §Scheduling — Requirements SCHED-01 through SCHED-07
- `.planning/REQUIREMENTS.md` §Countdown Widget — Requirements COUNT-01 through COUNT-04

### Prior Context
- `.planning/phases/01-calendar-integration-foundation/01-CONTEXT.md` — Timezone handling decisions (UTC storage, browser timezone display)

### Existing Code Patterns
- Real-time Socket.io implementation for instant sync
- Redux Toolkit for state management
- Activity lifecycle states already tracked
- Requests tab exists for pending actions

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- **Socket.io**: Real-time sync already working across devices
- **Requests tab**: Existing UI pattern for pending actions (scoring, deletions)
- **Activity lifecycle**: States already tracked (idea → scoring → ready → scheduled → done)
- **Redux Toolkit**: State management infrastructure in place

### Established Patterns
- **Real-time updates**: Socket.io broadcasts changes instantly
- **Status badges**: Activities already show status indicators
- **Modal patterns**: Existing modal UI components can be used
- **Mobile-first**: PWA optimized for mobile date/time pickers

### Integration Points
- Activity detail page needs "Schedule" button to trigger modal
- Home page needs countdown widget component at top
- scheduleService.js on backend handles proposal/accept/cancel logic
- Socket.io events for schedule_proposed, schedule_accepted, schedule_cancelled
- Requests tab shows pending proposals with accept/decline actions

</code_context>

<specifics>
## Specific Ideas

- Countdown should feel alive and dynamic (ticking down in real-time)
- Scheduling modal should be quick to open and use (no friction)
- Partner should clearly know when they have a pending proposal (Requests tab)
- Status badges should be obvious (color-coded or icon-based)
- Expiration should be silent and automatic (no user action needed)

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-core-scheduling-countdown*
*Context gathered: 2026-03-31*
