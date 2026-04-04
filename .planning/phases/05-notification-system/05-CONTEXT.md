# Phase 5: Notification System - Context

**Gathered:** 2026-04-04
**Status:** Ready for planning

<domain>
## Phase Boundary

Users receive timely notifications for scheduling and request activity via push delivery, with in-app Requests visibility as fallback, daily batching for non-urgent items, and dedupe/failure handling that preserves core scheduling flow.

</domain>

<decisions>
## Implementation Decisions

### Immediate delivery behavior
- **D-01:** Schedule proposals, cancellations, and acceptance-related immediate events default to **push + in-app Requests entry**.
- **D-02:** Requests tab remains the canonical in-app fallback path for actionable notification items.

### Batched digest timing
- **D-03:** Scoring requests and new ideas use a **single daily digest**.
- **D-04:** Daily digest sends at **user-local morning time** (not fixed server time).

### Failure handling
- **D-05:** Push delivery failures must **not block** schedule acceptance or core scheduling transitions.
- **D-06:** If push fails, request remains actionable in-app so user can still complete flow via Requests tab.

### Dedupe policy
- **D-07:** Deduplication key is **event type + related entity + recipient**.
- **D-08:** Only one active notification per dedupe key should exist at a time (prevents repeated alerts for same event).

### the agent's Discretion
- Exact digest trigger hour defaults and configuration mechanism for user-local morning.
- Delivery retry policy details (attempt count/backoff) as long as failures never block primary schedule flows.
- Concrete database/index implementation for dedupe enforcement.
- UX details for push permission prompt timing and copy.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Roadmap and phase scope
- `.planning/ROADMAP.md` §Phase 5: Notification System — Goal, success criteria, and dependency boundary.

### Requirements
- `.planning/REQUIREMENTS.md` §Notifications — NOTIF-01 through NOTIF-08.
- `.planning/REQUIREMENTS.md` §Out of Scope — guardrails against adding unrelated capabilities during this phase.

### Existing implementation references
- `backend/src/services/notificationService.js` — Current notification persistence/query/mark-read behavior.
- `backend/src/controllers/notificationController.js` — API response patterns and unread/batched retrieval flow.
- `backend/src/routes/notifications.js` — Notifications route surface and auth-gated endpoints.
- `frontend/src/pages/RequestsPage.jsx` — Current in-app fallback UI for pending actionable items.
- `frontend/src/components/Settings/NotificationSettings.jsx` — Existing client-side notification preferences UI baseline.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `backend/src/services/notificationService.js`: Existing create/list/count/mark-read primitives and `batch_date` grouping.
- `backend/src/routes/notifications.js`: Authenticated notification endpoints already wired.
- `frontend/src/pages/RequestsPage.jsx`: Existing queue UX for schedule/scoring/delete requests that can host fallback behavior.
- `frontend/src/components/Settings/NotificationSettings.jsx`: Existing toggles that can evolve into server-backed preferences.

### Established Patterns
- Backend uses service/controller/route layering with explicit async errors.
- Frontend uses Redux Toolkit and toast notifications for user feedback.
- Requests tab already acts as a centralized inbox model for pending actions.

### Integration Points
- Schedule flow events from `backend/src/services/scheduleService.js` should emit immediate notification creation.
- Idea/scoring events from activity/tinder/remember services should feed daily digest queueing logic.
- Socket/Redux update paths should keep Requests counts aligned when notifications are created/read.

</code_context>

<specifics>
## Specific Ideas

- Immediate scheduling events should notify through both channels by default so users get fast alerts and durable in-app visibility.
- Daily digest should respect user-local morning time to reduce notification fatigue and improve predictability.
- Dedupe must be strict enough to avoid repeat alerts for the same event/recipient pair.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 05-notification-system*
*Context gathered: 2026-04-04*
