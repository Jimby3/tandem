# Phase 5: Notification System

## Phase Goal
Users receive timely notifications via push with in-app fallback

## Requirements Covered
- NOTIF-01: Partner receives immediate push notification for schedule proposals
- NOTIF-02: Partner receives immediate push notification for schedule cancellations
- NOTIF-03: Batched notifications for scoring requests (once daily)
- NOTIF-04: Batched notifications for new ideas (once daily)
- NOTIF-05: PWA push notifications work when app is installed
- NOTIF-06: In-app "Requests" tab shows all pending notifications as fallback
- NOTIF-07: Notification delivery failures don't block schedule acceptance
- NOTIF-08: Each notification is sent only once (no repeated alerts)

## Decisions

### Notification Channels
**Decision:** Multi-channel approach:
1. Push notifications (via web-push) - primary
2. In-app Requests tab (persistent) - fallback
3. Socket.io real-time events (instant) - online users
**Rationale:** Redundancy ensures partner sees important notifications even if one channel fails
**Impact:** Partner notified via push when offline, Socket.io when online, Requests tab always available

### Immediate vs Batched
**Decision:**
- **Immediate:** Schedule proposals, schedule cancellations (time-sensitive)
- **Batched (once daily at 9 AM):** New ideas, scoring requests (not urgent)
**Rationale:** Time-sensitive actions need instant notification. Non-urgent grouped to reduce fatigue.
**Impact:** Partner gets instant alert for proposals, summary digest once daily for other items

### Push Notification Permissions
**Decision:** Request push permission when user first tries to schedule an activity (contextual), not on app load
**Rationale:** Permission requests with context have higher acceptance rates. "Allow notifications to know when your partner proposes plans" is compelling.
**Impact:** Better permission acceptance, user understands value before granting

### Notification Persistence
**Decision:** Store all notifications in database (notifications table), mark as `read` when user views Requests tab or clicks push notification
**Rationale:** Persistent storage enables in-app fallback, prevents duplicate sends, enables "mark all read"
**Impact:** Requests tab is source of truth, push notifications are just transport layer

### Deduplication Strategy
**Decision:** Before sending push notification, check if notification already exists with `sent_at IS NOT NULL` for same event (activity_id + type + recipient)
**Rationale:** Prevents duplicate alerts if cron runs twice or Socket.io + push both fire
**Impact:** Each event generates exactly one push notification

### Batching Implementation
**Decision:** Cron job runs daily at 9 AM local time (per user's timezone), queries unsent notifications of type 'scoring_request' or 'new_idea', groups by user, sends one push: "You have X new ideas and Y scoring requests"
**Rationale:** Single daily digest reduces notification fatigue, 9 AM is good time (morning but not too early)
**Impact:** User sees batched summary, can click through to Requests tab for details

### Push Notification Content
**Decision:**
- Proposal: "[Partner] proposed [Activity] for [Date/Time]. Accept?"
- Cancellation: "[Partner] cancelled [Activity]"
- Batch: "You have X new ideas and Y scoring requests"
**Rationale:** Specific, actionable, includes key context (what + who + when)
**Impact:** User can decide whether to open app based on notification content

### Fallback When Push Fails
**Decision:** If push notification fails (no subscription, permission denied, service worker offline), still create notification in database, show in Requests tab
**Rationale:** Requests tab is reliable fallback, doesn't depend on push API
**Impact:** Partner always sees pending requests even if push disabled

## Implementation Notes

### Existing Infrastructure
- `backend/src/services/notificationService.js` already has database persistence
- Requests tab already displays pending items
- Just needs web-push delivery and batching logic

### New Components
- **Push Notification Service:**
  - web-push library for sending notifications
  - VAPID keys generation and storage (environment variables)
  - Subscription management (store push subscriptions in database)
- **Push Subscription Endpoints:**
  - POST /notifications/subscribe (save push subscription)
  - DELETE /notifications/unsubscribe (remove subscription)
- **Batching Cron Job:**
  - Runs daily at 9 AM (uses node-cron with timezone support)
  - Groups unsent batch-type notifications by user
  - Sends summary push, marks as sent
- **Frontend Service Worker:**
  - vite-plugin-pwa generates service worker
  - Handles push notification display and click actions
  - Opens app to Requests tab when notification clicked

### Database Schema Updates
```sql
CREATE TABLE push_subscriptions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  keys JSONB NOT NULL, -- p256dh and auth keys
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

ALTER TABLE notifications ADD COLUMN sent_at TIMESTAMPTZ;
ALTER TABLE notifications ADD COLUMN notification_type TEXT CHECK (notification_type IN ('immediate', 'batched'));
```

### Success Criteria Checklist
- [ ] Partner receives immediate push notification for schedule proposals and cancellations
- [ ] User receives batched daily notifications for scoring requests and new ideas
- [ ] Push notifications work when PWA is installed on home screen
- [ ] In-app "Requests" tab shows all pending notifications as fallback
- [ ] Notification delivery failures don't block schedule acceptance
- [ ] Each notification is sent only once without duplicate alerts

## Out of Scope
- Email notifications (web push sufficient for v1)
- Granular notification preferences per type (simple on/off for v1)
- Notification snoozing or dismissal (can dismiss from device notification center)
- Custom notification sounds (browser default)

## Risks & Mitigations
- **Risk:** Push notification permissions denied by user
  - **Mitigation:** Requests tab is always available as fallback, app works fine without push
- **Risk:** Service worker doesn't register (PWA not installed)
  - **Mitigation:** Service worker works in browser too (not just installed PWA), graceful degradation
- **Risk:** VAPID keys leaked (security compromise)
  - **Mitigation:** Store in environment variables (not committed), rotate if compromised
- **Risk:** User timezone unknown (batching runs at wrong time)
  - **Mitigation:** Detect timezone from browser on login, store in user profile, fallback to UTC if unknown

## References
- Research: `.planning/research/FEATURES.md` (notification patterns from couples apps)
- Research: `.planning/research/STACK.md` (web-push library recommendation)
- Spec: `docs/superpowers/specs/2026-03-29-tandem-design.md` (Notifications section)
- Web Push Protocol: https://web.dev/push-notifications-overview/
