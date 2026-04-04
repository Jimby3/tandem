# Phase 05: Notification System - Research

**Researched:** 2026-04-04  
**Domain:** Web push notifications + in-app notification fallback for Tandem scheduling flows  
**Confidence:** MEDIUM-HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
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

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| NOTIF-01 | Partner receives immediate push notification for schedule proposals | Add push subscription storage + send-on-propose hook in schedule flow |
| NOTIF-02 | Partner receives immediate push notification for schedule cancellations | Add send-on-cancel hook with non-blocking failure handling |
| NOTIF-03 | Batched notifications for scoring requests (once daily) | Add digest queue + daily send job keyed by user-local date |
| NOTIF-04 | Batched notifications for new ideas (once daily) | Add same digest pipeline for suggestions/new ideas events |
| NOTIF-05 | PWA push notifications work when app is installed | Service worker push handlers + subscription lifecycle + VAPID |
| NOTIF-06 | Requests tab shows all pending notifications fallback | Keep/extend persisted notifications API and map to Requests UI |
| NOTIF-07 | Notification failures do not block schedule acceptance | Make push send best-effort with try/catch and async retry state |
| NOTIF-08 | Each notification sent only once | Enforce DB dedupe key unique index + idempotent enqueue/send logic |
</phase_requirements>

## Project Constraints (from copilot-instructions.md)

- Keep stack and architecture: Node/Express + React/Redux + PostgreSQL + Socket.io, with route→controller→service→DB layering.
- Follow existing naming/style conventions (camelCase JS modules, existing folder patterns).
- Keep self-hosted, two-user scope; avoid cloud-dependent or multi-tenant designs.
- Use existing test stack (Jest/Supertest backend, Vitest/RTL frontend).
- Planner should stay within GSD workflow conventions.

## Summary

Current code already has durable in-app notifications (`notifications` table + service/controller/routes), but no actual Web Push pipeline: no push subscription table, no VAPID config, no `push` event handler in service worker, and no backend sender (for example `web-push`).  

For Phase 5, the safest implementation is dual-path by default: always persist notification rows first (fallback path), then attempt push send asynchronously/non-blocking. This directly satisfies D-05/D-06 and avoids breaking schedule transitions when push fails.

**Primary recommendation:** Implement a DB-backed notification outbox with dedupe unique key (`type + related entity + recipient`) and non-blocking Web Push delivery, plus a daily per-user-timezone digest job for scoring/new-idea events.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| web-push | 3.6.7 (published 2024-01-16) | VAPID-based Web Push delivery from Node backend | Widely used Node server lib for Push API payload delivery |
| Service Worker + Push API (browser) | Browser-native | Receive push while PWA/background | Official web platform push path for installed PWAs |
| PostgreSQL (`pg`) | 8.13.3 (published 2025-02-13) | Durable queue/state/dedupe persistence | Already project standard DB layer |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| express | 4.19.2 (published 2024-03-25) | Subscription and notification API endpoints | Existing backend HTTP framework |
| socket.io | 4.8.1 (published 2024-10-25) | Immediate in-app count/state reconciliation | Keep Requests tab in sync when notification rows change |
| react/redux toolkit | 18.3.1 / 2.5.1 | Client notification settings + subscription flow state | Existing frontend state architecture |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| web-push | Firebase Cloud Messaging | Adds external service dependency; conflicts with self-hosted simplicity |
| DB-backed dedupe/outbox | In-memory retry queues | Loses reliability on restart and risks duplicates |

**Installation:**
```bash
cd backend && npm install web-push
```

## Architecture Patterns

### Recommended Project Structure
```text
backend/src/
├── services/
│   ├── notificationService.js        # persist + list + mark-read (+ dedupe aware create)
│   ├── pushService.js                # web-push VAPID send + retry orchestration
│   └── digestService.js              # daily batch collection + send
├── controllers/
│   └── notificationController.js     # subscriptions/preferences/read APIs
├── routes/
│   └── notifications.js              # include subscribe/unsubscribe endpoints
└── db/migrations/                    # push_subscriptions + dedupe indexes
frontend/
├── public/sw.js                      # add push + notificationclick handlers
└── src/components/Settings/          # push opt-in UX
```

### Pattern 1: Persist-first, push-second (non-blocking)
**What:** Create notification row first, then attempt push send in `try/catch`.  
**When to use:** proposal/cancel/immediate events and digest fanout.  
**Example:**
```javascript
// Source pattern: existing non-blocking side-effects in scheduleService.js
await createNotification(userId, payload); // durable fallback
try { await sendPush(userId, payload); } catch (e) { logAndQueueRetry(e); }
```

### Pattern 2: DB-enforced dedupe key
**What:** Compute deterministic key `(type, related_activity_id|related_schedule_id, recipient_user_id)` and enforce unique active row.  
**When to use:** all notification creation paths (immediate + digest enqueue).  
**Example:**
```sql
CREATE UNIQUE INDEX ux_notifications_dedupe_active
ON notifications (user_id, type, COALESCE(related_activity_id, 0), COALESCE(related_schedule_id, 0))
WHERE is_read = FALSE;
```

### Anti-Patterns to Avoid
- **Push-only delivery:** violates locked fallback requirement when push fails/offline.
- **Synchronous push in request critical path:** can block schedule acceptance (violates NOTIF-07/D-05).
- **Frontend-only dedupe:** cannot prevent duplicate sends across server restarts or concurrent requests.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Web Push encryption/protocol | Custom VAPID + payload encryption | `web-push` library | Protocol details are complex and easy to break |
| Delivery reliability | Ad-hoc memory queues | PostgreSQL-backed outbox/retry metadata | Survives restarts and supports auditing |
| Browser push runtime | Polling loop in app tab | Service Worker `push` + `notificationclick` events | Works when app is closed/backgrounded |

**Key insight:** Treat push as best-effort transport; treat DB notifications + Requests tab as source of truth.

## Common Pitfalls

### Pitfall 1: Insecure context breaks push silently
**What goes wrong:** Permission/subscription fails on non-HTTPS origins.  
**Why it happens:** Push/Notification APIs are secure-context constrained.  
**How to avoid:** Ensure production runs behind HTTPS; keep localhost only for local dev.  
**Warning signs:** `Notification.requestPermission` never resolves to `granted`, no PushSubscription created.

### Pitfall 2: Duplicate alerts from repeated lifecycle events
**What goes wrong:** Multiple proposal/cancel emits create repeated notifications.  
**Why it happens:** No server-side idempotency key.  
**How to avoid:** DB unique dedupe index + upsert semantics.  
**Warning signs:** Same activity/schedule generates multiple unread rows for same user/type.

### Pitfall 3: Digest timezone drift
**What goes wrong:** “Morning digest” sends at server time, not user-local time.  
**Why it happens:** Scheduler uses `CURRENT_DATE` without user timezone conversion.  
**How to avoid:** Use per-user timezone (`users.timezone`) and schedule window by user-local date/hour.  
**Warning signs:** Users receive digest at night/afternoon unexpectedly.

## Code Examples

Verified patterns from official/browser docs and current codebase:

### Service worker registration (current project baseline)
```javascript
// Source: frontend/src/main.jsx
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
```

### Non-blocking side-effect boundary
```javascript
// Source: backend/src/services/scheduleService.js (calendar update failure is logged, not thrown)
try {
  await updateCalendarEvent(userId, eventId, { summary: `${title} - Done` });
} catch (err) {
  console.error('Calendar update failed:', err.message);
}
```

### Web Push send shape
```javascript
// Source: web-push official README
import webpush from 'web-push';
webpush.setVapidDetails('mailto:admin@example.com', publicKey, privateKey);
await webpush.sendNotification(subscription, JSON.stringify(payload));
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| In-app only local toast + notifications table | Web Push + durable in-app fallback | Phase 5 target | Works when app backgrounded and still preserves in-app actionability |
| Batch by `batch_date` only | Per-user timezone-aware daily digest scheduling | Phase 5 target | Meets “user-local morning” requirement |
| Best-effort no dedupe guarantee | DB unique dedupe key + idempotent enqueue | Phase 5 target | Prevents repeated alerts (NOTIF-08) |

**Deprecated/outdated:**
- LocalStorage-only `NotificationSettings` as source of truth for delivery behavior; server-backed preferences/subscriptions are needed for push correctness.

## Open Questions

1. **Exact default local “morning” hour**
   - What we know: must be user-local morning (D-04).
   - What's unclear: specific default hour.
   - Recommendation: default to 08:00 local, configurable via server env.

2. **Retry policy bounds**
   - What we know: retries allowed if non-blocking (D-05).
   - What's unclear: max retries/backoff.
   - Recommendation: 3 attempts with exponential backoff (e.g., 1m, 5m, 30m), then mark failed and keep in-app fallback.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | backend/frontend runtime + web-push | ✓ | v24.14.1 | — |
| npm | install `web-push` and run tests | ✓ | 11.11.0 | — |
| PostgreSQL client (`psql`) | verify DB migrations/indexes | ✓ | 14.22 | — |
| Docker | local DB provisioning | ✓ | 29.3.1 | local postgres service |
| HTTPS origin | browser Push API in production | ✗ (env example uses `http://`) | — | localhost-only dev (not production) |

**Missing dependencies with no fallback:**
- Production HTTPS termination/cert setup for web push in deployed self-hosted environment.

**Missing dependencies with fallback:**
- If push unavailable, in-app Requests fallback remains functional by design (NOTIF-06/07).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Backend: Jest 29.7.0 + Supertest 7.0.0; Frontend: Vitest 3.0.5 + RTL |
| Config file | `backend/package.json` (jest), `frontend/vitest.config.js` |
| Quick run command | `cd backend && npm test -- schedule.test.js && cd ../frontend && npm test -- src/tests/store/scheduleSlice.test.js` |
| Full suite command | `cd backend && npm test && cd ../frontend && npm test` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| NOTIF-01 | push on schedule proposal | backend service + controller | `cd backend && npm test -- notifications.test.js` | ❌ Wave 0 |
| NOTIF-02 | push on schedule cancellation | backend service + controller | `cd backend && npm test -- notifications.test.js` | ❌ Wave 0 |
| NOTIF-03 | scoring digest daily | backend digest service | `cd backend && npm test -- digest.test.js` | ❌ Wave 0 |
| NOTIF-04 | new-ideas digest daily | backend digest service | `cd backend && npm test -- digest.test.js` | ❌ Wave 0 |
| NOTIF-05 | installed PWA receives push | frontend SW integration/manual smoke | `cd frontend && npm test -- src/tests/pwa/push.test.jsx` | ❌ Wave 0 |
| NOTIF-06 | Requests tab fallback shows pending | frontend page + store | `cd frontend && npm test -- src/tests/pages/RequestsPage.test.jsx` | ✅ partial |
| NOTIF-07 | delivery failure non-blocking | backend schedule/notification integration | `cd backend && npm test -- schedule.test.js notifications.test.js` | ⚠️ partial |
| NOTIF-08 | no duplicate alerts | DB/service dedupe tests | `cd backend && npm test -- notifications.test.js` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** targeted backend/frontend tests touched by task
- **Per wave merge:** full backend + frontend suites
- **Phase gate:** full suite green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `backend/tests/services/notificationService.test.js` — dedupe key + unread/read lifecycle
- [ ] `backend/tests/services/pushService.test.js` — web-push send, retry, and failure classification
- [ ] `backend/tests/services/digestService.test.js` — user-local morning batching behavior
- [ ] `backend/tests/api/notifications.test.js` — subscribe/unsubscribe + count/list contract
- [ ] `frontend/src/tests/pwa/pushServiceWorker.test.js` — `push` + `notificationclick` handlers
- [ ] `frontend/src/tests/pages/RequestsPage.test.jsx` additions — fallback visibility for persisted notification-backed items

## Sources

### Primary (HIGH confidence)
- Local codebase:
  - `backend/src/services/notificationService.js`
  - `backend/src/controllers/notificationController.js`
  - `backend/src/routes/notifications.js`
  - `backend/src/services/scheduleService.js`
  - `backend/src/db/migrations/007_create_notifications.sql`
  - `frontend/src/main.jsx`
  - `frontend/public/sw.js`
  - `frontend/src/pages/RequestsPage.jsx`
  - `frontend/src/components/Settings/NotificationSettings.jsx`
- MDN (official):
  - https://developer.mozilla.org/en-US/docs/Web/API/Push_API
  - https://developer.mozilla.org/en-US/docs/Web/API/Notification/requestPermission_static
  - https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification

### Secondary (MEDIUM confidence)
- web-push official README/API:
  - https://github.com/web-push-libs/web-push
- npm package metadata (version/date verification):
  - https://www.npmjs.com/package/web-push
  - https://www.npmjs.com/package/socket.io
  - https://www.npmjs.com/package/express

### Tertiary (LOW confidence)
- None

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** — validated against npm registry and current repo.
- Architecture: **MEDIUM-HIGH** — grounded in existing service/controller patterns; push-specific pieces are planned additions.
- Pitfalls: **HIGH** — directly evidenced by current code gaps and secure-context requirements.

**Research date:** 2026-04-04  
**Valid until:** 2026-05-04
