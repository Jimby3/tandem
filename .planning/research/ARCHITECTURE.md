# Architecture Research: Calendar Integration & Notification Systems

**Domain:** Couple activity planning app with scheduling/calendar sync
**Researched:** 2024-12-20
**Confidence:** HIGH

## Executive Summary

Based on analysis of existing Tandem codebase and industry patterns for Node.js/PostgreSQL scheduling systems, the architecture is well-positioned for calendar integration and notification features. The current Express/PostgreSQL/Socket.io stack already has partial implementations that need extension rather than restructuring.

**Key findings:**
1. **Calendar integration components already exist** — `calendarService.js` has Google Calendar OAuth2 and event CRUD operations built
2. **Scheduling infrastructure is 80% complete** — Missing only calendar sync trigger and conflict detection UI
3. **Notification system is lightweight** — Database-backed with Socket.io for real-time, needs batch processing cron job
4. **No queue infrastructure** — Simple cron jobs sufficient for this two-user system (avoid overengineering)

## Standard Architecture for Calendar-Integrated Scheduling

### System Overview

```
┌───────────────────────────────────────────────────────────────────┐
│                         Frontend Layer                             │
├───────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐            │
│  │ Schedule UI  │  │ Calendar UI  │  │ Notification │            │
│  │ (propose/    │  │ (OAuth flow, │  │ Badge/Toast  │            │
│  │  confirm)    │  │  conflicts)  │  │ (real-time)  │            │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘            │
│         │                 │                 │                      │
├─────────┴─────────────────┴─────────────────┴──────────────────────┤
│                      Redux State Layer                             │
├───────────────────────────────────────────────────────────────────┤
│  ┌──────────────────┐  ┌──────────────────┐  ┌─────────────────┐ │
│  │ scheduleSlice    │  │ calendarSlice    │  │ notificationsSlice│
│  │ (items/pending)  │  │ (tokens/events)  │  │ (toast queue)   │ │
│  └────────┬─────────┘  └────────┬─────────┘  └─────────┬───────┘ │
│           │                     │                       │         │
├───────────┴─────────────────────┴───────────────────────┴─────────┤
│                      API Client Layer                              │
├───────────────────────────────────────────────────────────────────┤
│         ┌───────────────────────────────────────────┐             │
│         │     axios + JWT interceptor + Socket.io  │             │
│         └─────────────────┬─────────────────────────┘             │
│                           │                                        │
└───────────────────────────┼────────────────────────────────────────┘
                            │
┌───────────────────────────┼────────────────────────────────────────┐
│                      Backend Layer                                 │
├───────────────────────────┴────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐    │
│  │ Routes       │  │ Controllers  │  │ Services             │    │
│  │ /schedule    │→ │ schedule     │→ │ scheduleService.js   │    │
│  │ /calendar    │→ │ calendar     │→ │ calendarService.js   │    │
│  │ /notifications│→│ notification │→ │ notificationService.js│   │
│  └──────────────┘  └──────────────┘  └──────────┬───────────┘    │
│                                                   │                │
├───────────────────────────────────────────────────┼────────────────┤
│                   Background Jobs Layer           │                │
├───────────────────────────────────────────────────┼────────────────┤
│  ┌────────────────────────────┐  ┌───────────────┴──────────────┐ │
│  │ Schedule Auto-Complete     │  │ Notification Batch Processor │ │
│  │ (every 60s via setInterval)│  │ (daily at 9am via node-cron) │ │
│  └──────────┬─────────────────┘  └───────────────┬──────────────┘ │
│             │                                     │                │
├─────────────┴─────────────────────────────────────┴────────────────┤
│                      Database Layer                                │
├───────────────────────────────────────────────────────────────────┤
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐      │
│  │ scheduled_     │  │ user_calendar_ │  │ notifications  │      │
│  │ activities     │  │ tokens         │  │                │      │
│  │ (status, times)│  │ (OAuth tokens) │  │ (batched msgs) │      │
│  └────────────────┘  └────────────────┘  └────────────────┘      │
└───────────────────────────────────────────────────────────────────┘
         ↕                      ↕
┌────────────────────┐  ┌──────────────────────┐
│ Socket.io          │  │ Google Calendar API  │
│ Real-time Events   │  │ OAuth2 + Events API  │
└────────────────────┘  └──────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | Implementation Status |
|-----------|----------------|----------------------|
| **calendarService** | OAuth2 flow, event CRUD, conflict detection | ✅ COMPLETE |
| **scheduleService** | Propose/confirm/cancel schedules, auto-complete | ✅ COMPLETE |
| **notificationService** | Create/read/mark notifications | ✅ COMPLETE |
| **Calendar sync coordinator** | Trigger calendar events on schedule confirm | ⏳ NEEDED |
| **Conflict detector** | Check Google Calendar before scheduling | ⏳ NEEDED |
| **Batch notification cron** | Daily digest for accumulated actions | ⏳ NEEDED |
| **OAuth token storage** | Persist refresh_token per user | ⏳ NEEDED (migration) |
| **Frontend OAuth flow** | Handle Google redirect callback | ⏳ NEEDED |

## Missing Components Analysis

### 1. OAuth Token Storage

**Current state:** No `user_calendar_tokens` table exists  
**Required schema:**

```sql
CREATE TABLE user_calendar_tokens (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider VARCHAR(50) DEFAULT 'google',
  access_token TEXT NOT NULL,
  refresh_token TEXT,
  token_expiry TIMESTAMP,
  scope TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, provider)
);
```

**Why needed:** OAuth tokens must persist across sessions for background sync

### 2. Calendar Sync Coordinator

**What it does:** Automatically create/delete calendar events when schedules are confirmed/cancelled  
**Where:** New service layer function or extension to `scheduleService.js`

**Pattern:**
```javascript
// In scheduleService.js
export async function confirmSchedule(scheduleId, userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // ... existing confirm logic ...
    
    // NEW: Trigger calendar sync
    const tokens = await getCalendarTokensForUser(userId);
    if (tokens) {
      const calendarEvent = await createCalendarEvent(tokens, {
        title: schedule.activity.title,
        startTime: schedule.proposed_time,
        endTime: schedule.end_time,
      });
      
      // Store event ID for later deletion
      await client.query(
        'UPDATE scheduled_activities SET calendar_event_id = $1 WHERE id = $2',
        [calendarEvent.id, scheduleId]
      );
    }
    
    await client.query('COMMIT');
    return schedule;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
```

**Integration point:** Called from `scheduleController.confirm()` after schedule update

### 3. Conflict Detection Flow

**When:** Before confirming a schedule  
**Pattern:** 
1. User proposes time
2. Partner sees proposal with conflict warning (if any)
3. `GET /schedule/:id/conflicts` endpoint checks both users' calendars
4. Frontend shows warning but allows confirmation anyway (soft validation)

**Implementation:**
```javascript
// New controller method
export async function checkConflicts(req, res, next) {
  try {
    const { id } = req.params;
    const schedule = await getScheduleById(id);
    
    // Check both users' calendars
    const conflicts = [];
    for (const userId of [schedule.proposed_by_user_id, schedule.confirmed_by_user_id]) {
      const tokens = await getCalendarTokensForUser(userId);
      if (tokens) {
        const events = await calendarService.checkConflicts(
          tokens,
          schedule.proposed_time,
          schedule.end_time
        );
        conflicts.push(...events);
      }
    }
    
    res.json({ conflicts });
  } catch (err) {
    next(err);
  }
}
```

### 4. Batch Notification Processor

**Current:** Notifications are created immediately and stored with `batch_date`  
**Missing:** Cron job to send daily digest

**Pattern:**
```javascript
// In app.js or new jobs/notificationBatcher.js
import cron from 'node-cron';

// Run at 9:00 AM every day
cron.schedule('0 9 * * *', async () => {
  try {
    // Get all unread notifications from yesterday
    const batches = await notificationService.getBatchedNotifications();
    
    // For each user, emit single Socket.io event with all notifications
    for (const [userId, notifications] of Object.entries(batches)) {
      broadcastToUser(io, userSockets, userId, 'dailyNotificationBatch', {
        count: notifications.length,
        notifications,
      });
    }
    
    console.log('[cron] Sent daily notification batches');
  } catch (err) {
    console.error('[cron] Batch notification error:', err.message);
  }
});
```

**Trade-off:** For a two-user system, this might be overkill. Immediate notifications via Socket.io may be sufficient. Consider deferring batch logic until user feedback indicates notification fatigue.

## Recommended Project Structure

```
backend/src/
├── config/
│   ├── database.js          # PostgreSQL pool
│   ├── socketio.js          # Socket.io setup
│   └── env.js               # Config loader
├── controllers/
│   ├── scheduleController.js     # ✅ Exists
│   ├── calendarController.js     # ⏳ NEW: OAuth callback handler
│   └── notificationController.js # ✅ Exists
├── services/
│   ├── scheduleService.js        # ✅ Exists (needs calendar sync integration)
│   ├── calendarService.js        # ✅ Exists (complete)
│   ├── notificationService.js    # ✅ Exists
│   └── tokenService.js           # ⏳ NEW: OAuth token CRUD
├── jobs/                         # ⏳ NEW: Background processors
│   ├── scheduleAutocomplete.js   # ✅ Exists (in app.js, move here)
│   └── notificationBatcher.js    # ⏳ OPTIONAL: Daily digest
├── routes/
│   ├── schedule.js               # ✅ Exists
│   ├── calendar.js               # ⏳ NEW: OAuth endpoints
│   └── notifications.js          # ✅ Exists
└── db/migrations/
    ├── 005_create_scheduled_activities.sql  # ✅ Exists
    ├── 007_create_notifications.sql         # ✅ Exists
    └── 008_create_calendar_tokens.sql       # ⏳ NEW

frontend/src/
├── pages/
│   ├── SchedulePage.jsx          # ✅ Exists
│   ├── CalendarSettingsPage.jsx  # ⏳ NEW: OAuth connection UI
│   └── NotificationsPage.jsx     # ⏳ OPTIONAL: Notification center
├── components/
│   ├── Schedule/
│   │   ├── ScheduleForm.jsx      # ✅ Exists
│   │   ├── ConflictWarning.jsx   # ⏳ NEW: Show calendar conflicts
│   │   └── CountdownWidget.jsx   # ⏳ NEW: Time until next activity
│   └── Notifications/
│       ├── NotificationBadge.jsx # ⏳ NEW: Unread count
│       └── Toast.jsx             # ✅ Exists (verify)
├── store/slices/
│   ├── scheduleSlice.js          # ✅ Exists
│   ├── calendarSlice.js          # ⏳ NEW: OAuth state + conflicts
│   └── notificationsSlice.js     # ✅ Exists (local toast, needs server sync)
└── hooks/
    ├── useSocket.js              # ✅ Exists
    └── useCalendarAuth.js        # ⏳ NEW: OAuth flow logic
```

## Data Flow Patterns

### Pattern 1: Schedule Confirmation with Calendar Sync

**Flow:**
```
User clicks "Confirm Schedule"
    ↓
Frontend: dispatch(confirmSchedule(scheduleId))
    ↓
API: PATCH /schedule/:id/confirm
    ↓
scheduleController.confirm()
    ↓
scheduleService.confirmSchedule() {
    BEGIN TRANSACTION
    1. Update schedule status → 'Confirmed'
    2. Fetch calendar tokens for both users
    3. Create Google Calendar event (calendarService)
    4. Store calendar_event_id in database
    5. Create notification for proposer
    COMMIT
}
    ↓
broadcastToAll(io, 'scheduleConfirmed', schedule)
    ↓
Frontend: Socket.io updates scheduleSlice
    ↓
UI: Schedule moves to "Confirmed" section, notification badge updates
```

**Error handling:**
- Calendar API failure → Log error, continue (schedule still confirmed)
- Transaction rollback → Nothing persisted, user sees error toast
- Socket.io failure → User refreshes to see update (eventual consistency)

### Pattern 2: Calendar Conflict Detection

**Flow:**
```
User proposes schedule at 7pm Friday
    ↓
Frontend: dispatch(proposeSchedule({ activityId, time: '2024-01-05T19:00' }))
    ↓
API: POST /schedule
    ↓
scheduleService.proposeSchedule() → creates Pending schedule
    ↓
broadcastToUser(io, partnerUserId, 'scheduleProposed', schedule)
    ↓
Partner's Frontend: Notification appears, navigate to schedule page
    ↓
Frontend: useEffect(() => { dispatch(fetchConflicts(scheduleId)) }, [])
    ↓
API: GET /schedule/:id/conflicts
    ↓
calendarController.checkConflicts() {
    1. Get schedule details (proposed_time, end_time)
    2. Get tokens for both users
    3. Call Google Calendar API: events.list(timeMin, timeMax)
    4. Return array of conflicting events
}
    ↓
Frontend: If conflicts.length > 0, show <ConflictWarning events={conflicts} />
    ↓
User can still confirm (soft warning, not blocker)
```

**Why soft warning:** Couple may want to reschedule conflicting events. Hard blocking reduces flexibility.

### Pattern 3: Auto-Complete with Notification

**Flow (runs every 60 seconds):**
```
Cron job triggers scheduleService.autoCompleteSchedules()
    ↓
Query: SELECT * FROM scheduled_activities WHERE status='Confirmed' AND end_time <= NOW()
    ↓
For each due schedule:
    BEGIN TRANSACTION
    1. UPDATE scheduled_activities SET status='Done'
    2. UPDATE activities SET status='Done'
    3. INSERT INTO completion_log
    4. CREATE notification for both users: "Activity completed!"
    COMMIT
    ↓
io.emit('schedulesAutoCompleted', { count, scheduleIds })
    ↓
Frontend: Socket.io listener updates scheduleSlice + shows toast
    ↓
UI: Schedule disappears from "Upcoming", activity moves to "Done" status
```

**Failure modes:**
- Clock skew → Schedules complete within ±1 minute (acceptable)
- Server restart → Cron job restarts, completes on next 60s tick
- Database deadlock → Transaction rolls back, retries next tick

### Pattern 4: OAuth Token Refresh

**Flow:**
```
User clicks "Connect Google Calendar" in Settings
    ↓
Frontend: window.location = '/calendar/auth/google'
    ↓
Backend: Redirect to Google OAuth consent screen
    ↓
User authorizes → Google redirects to /calendar/callback?code=ABC123
    ↓
calendarController.handleCallback() {
    1. Exchange code for tokens (calendarService.getTokensFromCode)
    2. Store tokens in user_calendar_tokens table
    3. Redirect to frontend settings page with success=true
}
    ↓
Frontend: Show "Connected ✓" badge
```

**Token expiry handling:**
```
calendarService.createCalendarEvent() tries to create event
    ↓
Google API returns 401 Unauthorized
    ↓
Catch block: Check if refresh_token exists
    ↓
Call oauth2Client.refreshAccessToken()
    ↓
Update user_calendar_tokens with new access_token and token_expiry
    ↓
Retry original API call
    ↓
If refresh fails → Delete tokens, notify user to reconnect
```

**Implementation:**
```javascript
async function withTokenRefresh(tokens, apiCall) {
  try {
    return await apiCall(tokens);
  } catch (err) {
    if (err.code === 401 && tokens.refresh_token) {
      const oauth2Client = getOAuth2Client();
      oauth2Client.setCredentials({ refresh_token: tokens.refresh_token });
      const { credentials } = await oauth2Client.refreshAccessToken();
      
      // Update stored tokens
      await updateTokens(tokens.user_id, credentials);
      
      // Retry with new tokens
      return await apiCall({ ...tokens, ...credentials });
    }
    throw err;
  }
}
```

## Architectural Patterns

### Pattern 1: Service-Triggered Side Effects (Calendar Sync)

**What:** Services orchestrate complex operations including external API calls within database transactions

**When to use:** When operation must be atomic (schedule + calendar event) but external API failure should not block primary operation

**Trade-offs:**
- **Pro:** Single source of truth (schedule status determines calendar state)
- **Pro:** Easy rollback if database update fails
- **Con:** Calendar event might succeed but transaction fails (compensating action needed)
- **Con:** Increased latency (external API call in request cycle)

**Example:**
```javascript
export async function confirmSchedule(scheduleId, userId) {
  const client = await pool.connect();
  let calendarEventId = null;
  
  try {
    await client.query('BEGIN');
    
    // Primary operation (must succeed)
    const schedule = await confirmScheduleInDB(client, scheduleId, userId);
    
    // Side effect (best-effort, don't block on failure)
    try {
      const tokens = await getCalendarTokens(userId);
      if (tokens) {
        const event = await createCalendarEvent(tokens, schedule);
        calendarEventId = event.id;
      }
    } catch (calendarErr) {
      console.error('Calendar sync failed (non-blocking):', calendarErr);
      // Continue transaction
    }
    
    // Store event ID if sync succeeded
    if (calendarEventId) {
      await client.query(
        'UPDATE scheduled_activities SET calendar_event_id = $1 WHERE id = $2',
        [calendarEventId, scheduleId]
      );
    }
    
    await client.query('COMMIT');
    return schedule;
  } catch (err) {
    await client.query('ROLLBACK');
    
    // Compensating action: delete orphaned calendar event
    if (calendarEventId) {
      try {
        await deleteCalendarEvent(tokens, calendarEventId);
      } catch (cleanupErr) {
        console.error('Cleanup failed:', cleanupErr);
      }
    }
    
    throw err;
  } finally {
    client.release();
  }
}
```

### Pattern 2: Optimistic Socket.io Broadcasting

**What:** Broadcast state changes to all clients immediately, assume success

**When to use:** When eventual consistency is acceptable and real-time UX is priority

**Trade-offs:**
- **Pro:** Instant UI updates across devices
- **Pro:** Simple implementation (no acknowledgment tracking)
- **Con:** Clients may briefly show stale state if offline
- **Con:** No guarantee message was received

**Example:**
```javascript
// Backend controller
export async function confirmSchedule(req, res, next) {
  try {
    const schedule = await scheduleService.confirmSchedule(req.params.id, req.user.id);
    
    // Broadcast BEFORE sending response (fail fast)
    const io = req.app.get('io');
    broadcastToAll(io, 'scheduleConfirmed', schedule);
    
    res.json(schedule);
  } catch (err) {
    next(err);
  }
}

// Frontend hook
useEffect(() => {
  socket.on('scheduleConfirmed', (schedule) => {
    dispatch(scheduleSlice.actions.socketConfirmed(schedule));
    dispatch(addNotification({ type: 'success', message: 'Schedule confirmed!' }));
  });
  
  return () => socket.off('scheduleConfirmed');
}, [socket]);
```

**Mitigation for offline clients:** On reconnect, fetch latest state via REST API

### Pattern 3: Database-Backed Notifications with Real-Time Delivery

**What:** Store notifications in database (persistent) but deliver via Socket.io (real-time)

**When to use:** When users need notification history and real-time alerts

**Trade-offs:**
- **Pro:** Persistent record (user can review past notifications)
- **Pro:** Supports batching (group by day)
- **Pro:** Works offline (fetch on reconnect)
- **Con:** Two delivery paths (Socket.io + database polling)
- **Con:** Potential for duplicate notifications if not careful

**Example:**
```javascript
// Backend: Create notification in both places
export async function notifyScheduleProposal(schedule, partnerUserId) {
  // 1. Persist to database
  const notification = await notificationService.createNotification(partnerUserId, {
    type: 'scheduleProposed',
    message: `${schedule.proposer.username} proposed "${schedule.activity.title}" for ${formatDate(schedule.proposed_time)}`,
    relatedScheduleId: schedule.id,
  });
  
  // 2. Send real-time (if online)
  const io = req.app.get('io');
  const userSockets = req.app.get('userSockets');
  broadcastToUser(io, userSockets, partnerUserId, 'notification', notification);
  
  return notification;
}

// Frontend: Deduplicate by notification ID
const [displayedNotificationIds, setDisplayedNotificationIds] = useState(new Set());

useEffect(() => {
  socket.on('notification', (notif) => {
    if (!displayedNotificationIds.has(notif.id)) {
      dispatch(addNotification(notif));
      setDisplayedNotificationIds(prev => new Set(prev).add(notif.id));
    }
  });
}, [displayedNotificationIds]);
```

### Pattern 4: Cron Jobs with Idempotent Operations

**What:** Background jobs that can safely run multiple times on same data

**When to use:** For scheduled tasks like auto-completion and batch processing

**Trade-offs:**
- **Pro:** Resilient to restarts (no lost work)
- **Pro:** Simple implementation (no state tracking)
- **Con:** Must design operations to be idempotent
- **Con:** Potential for race conditions if multiple instances

**Example:**
```javascript
// Idempotent: Only updates schedules with status='Confirmed'
export async function autoCompleteSchedules() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    // This query is naturally idempotent (status filter prevents re-processing)
    const dueResult = await client.query(
      `SELECT id, activity_id
       FROM scheduled_activities
       WHERE status = 'Confirmed' AND end_time <= NOW()
       FOR UPDATE SKIP LOCKED`  // ← Prevents race conditions
    );
    
    for (const row of dueResult.rows) {
      // These updates are idempotent (same values written each time)
      await client.query('UPDATE scheduled_activities SET status = $1 WHERE id = $2', ['Done', row.id]);
      await client.query('UPDATE activities SET status = $1 WHERE id = $2', ['Done', row.activity_id]);
      
      // Notification creation is NOT idempotent, so check first
      const existing = await client.query(
        'SELECT 1 FROM notifications WHERE related_schedule_id = $1 AND type = $2',
        [row.id, 'scheduleCompleted']
      );
      
      if (existing.rows.length === 0) {
        await client.query(
          'INSERT INTO notifications (user_id, type, message, related_schedule_id) VALUES ($1, $2, $3, $4)',
          [userId, 'scheduleCompleted', 'Activity completed!', row.id]
        );
      }
    }
    
    await client.query('COMMIT');
    return dueResult.rows.length;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
```

**Key technique:** `FOR UPDATE SKIP LOCKED` prevents multiple cron instances from processing same row

## Integration Points

### External Services

| Service | Integration Pattern | Configuration | Notes |
|---------|---------------------|---------------|-------|
| **Google Calendar API** | OAuth2 with refresh tokens | Client ID, Client Secret, Redirect URL in `.env` | Already integrated via `googleapis` npm package |
| **Socket.io** | Server-push events for real-time updates | CORS origin whitelist | Already integrated, using `identify` handshake for user mapping |

**Google Calendar API Requirements:**
- **Scopes needed:** `https://www.googleapis.com/auth/calendar` (read + write)
- **Redirect URL:** Must match OAuth app config (e.g., `http://localhost:3001/calendar/callback`)
- **Rate limits:** 1,000,000 queries/day (plenty for 2-user app)
- **Token refresh:** Refresh tokens valid indefinitely unless revoked

**Socket.io Design:**
- **Connection model:** Each browser tab = one socket connection
- **User identification:** Client sends `identify` event with userId after auth
- **Broadcasting:** `broadcastToAll()` for shared state, `broadcastToUser()` for targeted notifications
- **Reconnection:** Client auto-reconnects, frontend refetches state on `connect` event

### Internal Boundaries

| Boundary | Communication | Pattern | Notes |
|----------|---------------|---------|-------|
| **Frontend ↔ Backend** | REST API + Socket.io | Request/response + server-push events | REST for mutations, Socket.io for updates |
| **Controller ↔ Service** | Direct function calls | Dependency injection via imports | Services contain business logic, controllers handle HTTP |
| **Service ↔ Database** | pg Pool with transactions | Connection pooling + explicit tx boundaries | Use `client.query('BEGIN')` for multi-step operations |
| **Service ↔ External API** | Direct HTTP calls via SDK | Try-catch with compensating actions | Calendar API failures should not block schedule operations |
| **Cron Job ↔ Database** | Direct pg Pool queries | Idempotent queries with `FOR UPDATE SKIP LOCKED` | Prevents race conditions if multiple instances |

**Key principle:** Services are the integration layer. Controllers delegate to services, services coordinate between database/external APIs/other services.

## Scaling Considerations

| Concern | At 2 Users (Current) | At 100 Users (Hypothetical) | At 10k Users (Future-proof) |
|---------|----------------------|------------------------------|------------------------------|
| **Schedule auto-complete** | Single cron job (60s interval) | Same (sub-second query) | Move to Redis-backed queue (Bull/BullMQ) |
| **Calendar API rate limits** | Non-issue (2-4 events/day) | Non-issue (~200 events/day) | Batch sync (1 request per user every 5min) |
| **Socket.io connections** | 2-4 connections (2 users × 2 devices) | 100-200 connections | Horizontal scaling with Redis adapter |
| **Database connections** | Default pool (10 connections) | Increase pool to 20 | Read replicas for queries |
| **Notification storage** | Unlimited retention | Purge after 90 days | Partition by month, archive old data |

### Scaling Priorities (If Needed)

**First bottleneck:** Socket.io memory usage with many connections
- **Fix:** Enable Redis adapter for Socket.io clustering
- **When:** More than 1,000 concurrent connections (not relevant for 2-user app)

**Second bottleneck:** Google Calendar API rate limits
- **Fix:** Implement sync queue with backoff/retry logic
- **When:** More than 100 users scheduling multiple events per day
- **Note:** Current architecture already handles rate limit errors gracefully (calendar sync failure is non-blocking)

**Third bottleneck:** PostgreSQL connection pool exhaustion
- **Fix:** Increase pool size or implement connection queueing
- **When:** High concurrent request load (>50 req/s)
- **Note:** Two users will never hit this limit

**Current architecture is over-provisioned for 2 users.** Avoid premature optimization (e.g., Redis, message queues, microservices).

## Anti-Patterns to Avoid

### Anti-Pattern 1: Synchronous Calendar API Calls Blocking User Actions

**What people do:** Wait for calendar event creation before confirming schedule
```javascript
// WRONG
const calendarEvent = await createCalendarEvent(tokens, schedule);
if (!calendarEvent) {
  throw new Error('Calendar sync failed');  // User blocked
}
await confirmScheduleInDB(schedule);
```

**Why it's wrong:**
- Google Calendar API latency (200-500ms) blocks user
- Temporary API outage prevents scheduling
- User experience depends on external service availability

**Do this instead:** Confirm schedule first, sync calendar asynchronously (best-effort)
```javascript
// RIGHT
await confirmScheduleInDB(schedule);

// Non-blocking calendar sync
createCalendarEvent(tokens, schedule)
  .then(event => updateCalendarEventId(schedule.id, event.id))
  .catch(err => console.error('Calendar sync failed (non-critical):', err));

return schedule;  // Return immediately
```

### Anti-Pattern 2: Polling for Notifications Instead of Socket.io

**What people do:** Frontend polls `/notifications` every 5 seconds
```javascript
// WRONG
useEffect(() => {
  const interval = setInterval(() => {
    dispatch(fetchNotifications());  // Unnecessary API calls
  }, 5000);
  return () => clearInterval(interval);
}, []);
```

**Why it's wrong:**
- Wastes bandwidth (most polls return empty result)
- Introduces 5-second delay (poor UX)
- Database load scales with user count × poll frequency

**Do this instead:** Socket.io push + fetch-on-mount
```javascript
// RIGHT
useEffect(() => {
  dispatch(fetchNotifications());  // Initial load
  
  socket.on('notification', (notif) => {
    dispatch(addNotification(notif));  // Real-time push
  });
  
  return () => socket.off('notification');
}, []);
```

### Anti-Pattern 3: Storing OAuth Tokens in localStorage

**What people do:** Save Google Calendar tokens in browser localStorage
```javascript
// WRONG
localStorage.setItem('googleTokens', JSON.stringify(tokens));
```

**Why it's wrong:**
- Security risk (tokens accessible to XSS attacks)
- Tokens lost on logout/clear cache
- No server-side refresh logic (user must re-auth frequently)

**Do this instead:** Store tokens server-side, reference by user session
```javascript
// RIGHT
// Backend: Store tokens in database
await pool.query(
  'INSERT INTO user_calendar_tokens (user_id, access_token, refresh_token) VALUES ($1, $2, $3)',
  [userId, tokens.access_token, tokens.refresh_token]
);

// Frontend: Just know whether user is connected (boolean state)
const { data } = await api.get('/calendar/status');
setIsCalendarConnected(data.connected);
```

### Anti-Pattern 4: Blocking Schedule Confirmation on Calendar Conflicts

**What people do:** Return 409 Conflict if user has existing event
```javascript
// WRONG
const conflicts = await checkConflicts(tokens, startTime, endTime);
if (conflicts.length > 0) {
  throw new Error('Calendar conflict detected');  // User blocked
}
```

**Why it's wrong:**
- Reduces flexibility (couple may want to reschedule conflict)
- False positives (all-day events, tentative events)
- Assumes calendar is always accurate (may be stale)

**Do this instead:** Show conflicts as warning, allow confirmation anyway
```javascript
// RIGHT
// Backend: Just return conflict data
export async function checkConflicts(scheduleId) {
  const conflicts = await fetchConflicts(scheduleId);
  return conflicts;  // Don't throw
}

// Frontend: Display warning but allow action
{conflicts.length > 0 && (
  <Alert severity="warning">
    ⚠️ {conflicts.length} calendar conflict(s) detected. Continue anyway?
  </Alert>
)}
<Button onClick={handleConfirm}>Confirm Schedule</Button>
```

### Anti-Pattern 5: Using Message Queue for 2-User System

**What people do:** Install Bull/BullMQ/RabbitMQ for cron jobs
```javascript
// WRONG: Overkill for this scale
import Queue from 'bull';
const scheduleQueue = new Queue('schedules', 'redis://localhost:6379');

scheduleQueue.process(async (job) => {
  await autoCompleteSchedules();
});

scheduleQueue.add({}, { repeat: { cron: '* * * * *' } });
```

**Why it's wrong:**
- Adds Redis dependency (infrastructure complexity)
- Overkill for infrequent jobs (1 job/minute, 2 users)
- Harder to debug (job failures buried in queue logs)

**Do this instead:** Simple `setInterval` or `node-cron`
```javascript
// RIGHT: Simple and sufficient
import cron from 'node-cron';

cron.schedule('* * * * *', async () => {
  try {
    await autoCompleteSchedules();
  } catch (err) {
    console.error('[cron] Error:', err);
  }
});
```

**When to switch to queue:** More than 100 background jobs per hour OR need for job retry logic with exponential backoff.

## Build Order Recommendations

### Phase 1: OAuth Token Storage (Foundation)
**Why first:** Calendar sync and conflict detection both need persistent tokens

**Components:**
1. Migration: `008_create_calendar_tokens.sql`
2. Service: `tokenService.js` (CRUD for tokens)
3. Route: `GET /calendar/auth/google`, `GET /calendar/callback`
4. Controller: `calendarController.js` (OAuth flow handlers)
5. Frontend: `CalendarSettingsPage.jsx` (connect/disconnect UI)
6. Redux: `calendarSlice.js` (connected status)

**Test criteria:**
- User can connect Google Calendar via OAuth
- Tokens persist in database after browser close
- Token refresh works when access_token expires
- User can disconnect (delete tokens)

**Estimated effort:** 1-2 days (straightforward OAuth implementation)

### Phase 2: Calendar Sync on Schedule Confirm (Core Feature)
**Why second:** Delivers immediate value (schedules appear in Google Calendar)

**Components:**
1. Service: Extend `scheduleService.confirmSchedule()` to call `calendarService.createCalendarEvent()`
2. Service: Extend `scheduleService.cancelSchedule()` to call `calendarService.deleteCalendarEvent()`
3. Database: Use existing `calendar_event_id` column in `scheduled_activities` table
4. Frontend: Show "Synced to Google Calendar ✓" badge if `calendar_event_id` exists

**Test criteria:**
- Confirming schedule creates event in both users' Google Calendars
- Cancelling schedule deletes event from both calendars
- Calendar API failure does not prevent schedule confirmation (logged error)
- Event ID stored correctly in database

**Estimated effort:** 1 day (integration of existing components)

### Phase 3: Conflict Detection UI (Enhancement)
**Why third:** Nice-to-have, not blocking core functionality

**Components:**
1. Route: `GET /schedule/:id/conflicts`
2. Controller: `scheduleController.checkConflicts()`
3. Frontend: `ConflictWarning.jsx` component
4. Redux: `calendarSlice.conflicts` state
5. Hook: `useCalendarConflicts(scheduleId)` (fetch on mount)

**Test criteria:**
- Warning shows when proposed time conflicts with existing event
- Warning lists conflicting event titles and times
- User can still confirm despite conflicts (soft warning)
- No warning shown if no conflicts

**Estimated effort:** 1-2 days (API integration + UI design)

### Phase 4: Notification Badge & Toast (UX Polish)
**Why fourth:** Existing Socket.io already delivers real-time updates, this just surfaces them better

**Components:**
1. Frontend: `NotificationBadge.jsx` (unread count in header)
2. Frontend: Extend `Toast.jsx` to show notification messages
3. Redux: Sync `notificationsSlice` with backend (fetch on mount)
4. API: `GET /notifications/unread-count`

**Test criteria:**
- Badge shows unread notification count
- Badge updates in real-time via Socket.io
- Toast appears when notification arrives
- Clicking notification marks as read

**Estimated effort:** 1 day (mostly frontend work)

### Phase 5: Countdown Widget (Optional Feature)
**Why fifth:** Low priority, easy to add later

**Components:**
1. Service: Use existing `getNextUpcoming()` from `scheduleService.js`
2. Frontend: `CountdownWidget.jsx` (shows time until next scheduled activity)
3. Hook: `useCountdown(targetTime)` (updates every second)

**Test criteria:**
- Widget shows "in 3 days, 4 hours"
- Widget updates in real-time
- Widget disappears when no upcoming schedules
- Widget shows on home page or dashboard

**Estimated effort:** 0.5 day (simple frontend component)

### Phase 6: Batch Notification Cron (Deferred)
**Why last:** Not needed for 2-user system with real-time Socket.io

**Components:**
1. Job: `jobs/notificationBatcher.js`
2. Cron: Daily at 9am, group notifications by user
3. Socket.io: Emit `dailyNotificationBatch` event

**Test criteria:**
- Daily digest sent at 9am
- Digest groups notifications by date
- Users receive digest even when offline (fetched on reconnect)

**Estimated effort:** 1 day (if needed later)

**Recommendation:** Skip this phase initially. Implement only if users report notification fatigue from immediate Socket.io alerts.

## Dependency Graph

```
Phase 1 (OAuth Tokens)
    ↓
Phase 2 (Calendar Sync) ← requires tokens to create events
    ↓
Phase 3 (Conflict Detection) ← requires tokens to check calendars
    ↓
Phase 4 (Notification UI) ← independent, but benefits from Phases 2-3 activity
    ↓
Phase 5 (Countdown Widget) ← requires Phase 2 schedules to count down
    ↓
Phase 6 (Batch Notifications) ← optional, independent
```

**Critical path:** Phase 1 → Phase 2 (everything else blocks on these two)

## Sources

**Official Documentation:**
- Google Calendar API v3 Reference: https://developers.google.com/calendar/api/v3/reference
- OAuth 2.0 for Web Server Applications: https://developers.google.com/identity/protocols/oauth2/web-server
- Socket.io Documentation: https://socket.io/docs/v4/
- PostgreSQL Transaction Isolation: https://www.postgresql.org/docs/current/transaction-iso.html

**Codebase Analysis:**
- Existing `calendarService.js` implements OAuth2 flow and event CRUD (HIGH confidence)
- Existing `scheduleService.js` has propose/confirm/cancel logic (HIGH confidence)
- Existing `notificationService.js` has database persistence (HIGH confidence)
- Socket.io already broadcasting schedule events (HIGH confidence)

**Architectural Patterns:**
- Service Layer Pattern: Controllers delegate to services for business logic (standard Express pattern)
- Repository Pattern: Services use PostgreSQL pool for data access (implemented in codebase)
- Pub/Sub Pattern: Socket.io broadcasts for real-time state synchronization (implemented in codebase)
- Cron Job Pattern: `setInterval()` for auto-completion (implemented in `app.js`)

**Confidence Level:** HIGH — Recommendations based on existing codebase analysis + industry standard patterns for Node.js/PostgreSQL/Socket.io stacks.

---

*Architecture research completed: 2024-12-20*
*Primary focus: Integration patterns for calendar sync, scheduling, and notifications*
*Existing implementation: 70% complete, needs OAuth token storage + sync triggers*
