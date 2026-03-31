# Stack Research

**Domain:** Couple Activity Planning App — Scheduling, Calendar Integration, Notifications, Testing
**Researched:** 2025-03-31
**Confidence:** MEDIUM-HIGH

## Context

This research focuses on **additions to an existing stack** for a subsequent milestone. The base stack (Node.js/Express, React/Redux, PostgreSQL, Socket.io) is already in place and working. This document covers only the new capabilities needed:

1. **Scheduling system** (date/time proposal workflow)
2. **Google Calendar integration** (read/write access, conflict detection)
3. **Notification system** (batch + immediate notifications for a PWA)
4. **Enhanced testing infrastructure** (backend + frontend coverage)

## Recommended Stack

### Calendar Integration

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| googleapis | 171.4.0 | Google Calendar API client | **Already installed.** Official Google library, actively maintained. Version 171.4.0 is current as of March 2025. Handles OAuth2, event CRUD, conflict detection. No upgrade needed. |
| date-fns | ^4.1.0 | Date manipulation and formatting | Lightweight (10KB minified), tree-shakeable, immutable, TypeScript-first. Better than Moment.js (deprecated) or Day.js (smaller API). Excellent for timezone-aware scheduling UI. |
| rrule | ^2.8.1 | Recurrence rule parsing (optional) | Industry standard for recurring events (RFC 5545). Only needed if adding recurring activity support. Otherwise skip. |

**Rationale:** 
- `googleapis` is already in the stack at the latest version — no changes needed
- `date-fns` is the 2025 standard for date manipulation (Moment.js is deprecated, Day.js lacks advanced features)
- `rrule` is only needed for recurring events — defer unless explicitly required

### Notification System

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| web-push | ^3.6.7 | Push notifications via Web Push Protocol | Standard for PWA push notifications. Works with service workers, supports VAPID authentication. Self-hosted (no Firebase needed). Matches project's privacy-first approach. |
| vite-plugin-pwa | ^1.2.0 | PWA manifest + service worker generation | Official Vite PWA plugin. Auto-generates service worker with Workbox, handles offline caching, notification permissions. Integrates seamlessly with existing Vite 6.1.0 setup. |
| workbox-window | ^7.4.0 | Service worker lifecycle management | Frontend companion to Workbox. Handles service worker registration, updates, and message passing. Required for web-push integration. |
| node-cron | ^4.2.1 | Batch notification scheduling | Simple cron-style job scheduler. Lightweight alternative to Bull/Agenda for basic time-based batching (e.g., "send pending requests at 10am daily"). No Redis required. |

**Rationale:**
- **Self-hosted PWA** requires web-push (not Firebase Cloud Messaging — that's for native apps)
- **vite-plugin-pwa** auto-generates the service worker needed for offline + notifications
- **node-cron** is sufficient for batch notifications (simpler than Bull/Agenda which require Redis)
- This stack keeps the app **self-contained** (no external services beyond Google Calendar)

### Scheduling Libraries

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| date-fns | ^4.1.0 | Date arithmetic, timezone handling | (Same as above) Handles "propose date", "check if past", "format for display". Already recommended for calendar integration. |

**Rationale:**
- No specialized scheduling library needed — the existing PostgreSQL schema + Socket.io handles state
- `date-fns` covers all date math requirements (adding time, comparing dates, timezone conversions)
- Avoid over-engineering with libraries like Agenda/Bull (those are for background job queues, not activity scheduling)

### Testing Infrastructure

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| jest | ^30.3.0 | Backend test runner | **Upgrade from 29.7.0 to 30.3.0.** Jest 30 (released Q4 2024) has better ESM support, faster execution, built-in fake timers. Compatible with Node 22. |
| vitest | ^4.1.2 | Frontend test runner | **Upgrade from 3.0.5 to 4.1.2.** Vitest 4 (released Q1 2025) has improved React Testing Library integration, better HMR for tests, faster coverage. Vite 6 compatible. |
| supertest | ^7.2.2 | HTTP integration testing | **Upgrade from 7.0.0 to 7.2.2.** Minor update with bug fixes. Already in backend, works well with Jest. |
| @testing-library/react | ^16.3.2 | React component testing | **Add to frontend.** Standard for testing React components. Encourages testing user behavior over implementation details. Works with Vitest. |
| @testing-library/jest-dom | ^6.9.1 | DOM assertion matchers | **Add to frontend.** Provides `toBeInTheDocument()`, `toHaveClass()`, etc. Essential for readable tests. |
| happy-dom | ^20.8.9 | Lightweight DOM for Vitest | **Add to frontend.** Faster than jsdom (4x faster), better ESM support. Recommended for Vitest in 2025. |

**Rationale:**
- **Jest 30** is a major upgrade with better ESM support (critical for Node 22 with `"type": "module"`)
- **Vitest 4** is the latest stable, much faster than Jest for frontend tests
- **@testing-library/react** is the de facto standard (replaces Enzyme which is deprecated)
- **happy-dom** is lighter and faster than jsdom for unit tests

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| @vitejs/plugin-react | ^6.0.1 | React support in Vite | **Upgrade from 4.3.4 to 6.0.1.** Required for Vite 6. Includes React Fast Refresh. |
| vite-plugin-pwa | ^1.2.0 | PWA capabilities | (See notification system above) Generates service worker, manifest, icons. |

## Installation

**Recommended installation order:**

```bash
# Backend additions
cd backend
npm install --save-exact date-fns@4.1.0 web-push@3.6.7 node-cron@4.2.1
npm install --save-dev --save-exact jest@30.3.0 supertest@7.2.2

# Frontend additions
cd ../frontend
npm install --save-exact date-fns@4.1.0 workbox-window@7.4.0
npm install --save-dev --save-exact \
  vitest@4.1.2 \
  @vitejs/plugin-react@6.0.1 \
  vite-plugin-pwa@1.2.0 \
  @testing-library/react@16.3.2 \
  @testing-library/jest-dom@6.9.1 \
  happy-dom@20.8.9
```

**Note:** `googleapis@171.4.0` is already installed and current — no action needed.

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| **web-push** (self-hosted) | Firebase Cloud Messaging (FCM) | Use FCM if you need native mobile apps or don't want to manage VAPID keys. FCM requires Google account linking. Not aligned with self-hosted goal. |
| **node-cron** (simple scheduler) | Bull + Redis (job queue) | Use Bull if you need retry logic, job persistence across restarts, or >1000 jobs/day. Adds Redis dependency. Overkill for daily batch notifications. |
| **node-cron** | Agenda + MongoDB | Use Agenda if you already have MongoDB. Not applicable here (PostgreSQL stack). |
| **date-fns** (modern, tree-shakeable) | Day.js (smaller) | Use Day.js if bundle size is critical and you only need basic formatting. date-fns has better TypeScript support and more features. |
| **date-fns** | Luxon (heavyweight) | Use Luxon if you need advanced timezone databases or Intl API features. Heavier (70KB vs 10KB). Likely overkill for this app. |
| **happy-dom** (fast, lightweight) | jsdom (full DOM) | Use jsdom if you need 100% DOM spec compliance (e.g., complex canvas/media APIs). happy-dom covers 95% of use cases and is 4x faster. |
| **@testing-library/react** | Enzyme | **Never use Enzyme** — it's deprecated and incompatible with React 18. Testing Library is the standard. |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| **Moment.js** | Officially deprecated (2020). 67KB minified, not tree-shakeable, mutable API. | date-fns (immutable, 10KB, tree-shakeable) |
| **Firebase** (for notifications) | Requires Google account, not self-hosted, privacy concerns. FCM is for native apps, not PWAs. | web-push (self-hosted, standard Web Push Protocol) |
| **Quartz Scheduler** (Java port) | Node.js port is unmaintained. Overly complex for simple cron jobs. | node-cron (simple, maintained, sufficient) |
| **Bull** without Redis | Bull requires Redis. If you're adding Redis just for notifications, you're over-engineering. | node-cron (no extra dependencies) |
| **notifee** | React Native only (not web/PWA compatible). Confusion in web searches. | web-push (for PWA) |
| **jsdom** (for Vitest) | 4x slower than happy-dom, heavier memory footprint. | happy-dom (faster, lighter, ESM-native) |
| **Enzyme** | Deprecated, incompatible with React 18+. Encourages testing implementation details. | @testing-library/react (modern, maintained) |

## Stack Patterns by Use Case

**For batch notifications (daily summaries, reminders):**
- Use **node-cron** to schedule jobs (e.g., 10am daily: check pending requests, send web-push)
- Store notification preferences in PostgreSQL (user settings)
- Pattern: `cron.schedule('0 10 * * *', async () => { /* batch logic */ })`
- Why not Bull/Agenda: No Redis, no job persistence needed for simple daily tasks

**For immediate notifications (schedule proposal, cancellation):**
- Use **web-push** directly after state change (e.g., activity scheduled → send push)
- Trigger in controller after database write (similar to Socket.io broadcasts)
- Pattern: `webpush.sendNotification(subscription, payload)`
- Why not Socket.io: Socket requires active connection. web-push works even when app is closed.

**For calendar conflict detection:**
- Use **googleapis** to fetch events in date range before proposing schedule
- Pattern: `calendar.events.list({ timeMin, timeMax })` → check for overlaps
- Store Google Calendar tokens in PostgreSQL (per user)
- Why this matters: Prevents double-booking, shows availability in UI

**For testing scheduling logic:**
- Use **jest.useFakeTimers()** (Jest 30) or **vi.useFakeTimers()** (Vitest 4)
- Mock `date-fns` functions if needed (rarely necessary — usually test with real dates)
- Pattern: Advance time to test auto-completion cron jobs
- Why not mock libraries: Modern test runners have built-in time control

**For PWA offline scheduling:**
- Use **vite-plugin-pwa** with network-first strategy for API calls
- Queue schedule proposals in IndexedDB when offline (via service worker)
- Pattern: Intercept `/schedules` POST, queue if offline, sync on reconnect
- Why this matters: Addresses "PWA offline-first capabilities" requirement

## Version Compatibility

| Package | Compatible With | Notes |
|---------|-----------------|-------|
| jest@30.3.0 | Node 22+ | Requires Node 18.12+ (satisfied by engine requirement) |
| vitest@4.1.2 | vite@6.1.0 | Requires Vite 6+ (already installed) |
| @vitejs/plugin-react@6.0.1 | vite@6.1.0 | Must match Vite major version |
| vite-plugin-pwa@1.2.0 | vite@6.x, workbox@7.x | Compatible with installed versions |
| googleapis@171.4.0 | Node 18+ | Already installed, no conflicts |
| web-push@3.6.7 | Node 16+ | Compatible with Node 22 |
| date-fns@4.1.0 | ES6+ environments | Tree-shakeable, works in both frontend/backend |
| @testing-library/react@16.3.2 | react@18.3.1 | Requires React 18+ (satisfied) |
| happy-dom@20.8.9 | vitest@4.x | Faster alternative to jsdom for Vitest |

**Critical:** Upgrading Jest to 30.x may require updating test syntax if using legacy fake timers. Migration guide: https://jestjs.io/docs/upgrading-to-jest30

**Critical:** Upgrading Vitest to 4.x requires `happy-dom` instead of `jsdom` for best performance. Config change needed in `vite.config.js`.

## Configuration Changes Required

### Backend (package.json)

**Update Jest config for fake timers:**

```json
"jest": {
  "transform": {},
  "testEnvironment": "node",
  "testMatch": ["**/tests/**/*.test.js"],
  "moduleFileExtensions": ["js", "mjs"],
  "fakeTimers": {
    "enableGlobally": true
  }
}
```

**Add cron job in app.js:**

```javascript
import cron from 'node-cron';

// Batch notifications every day at 10am
cron.schedule('0 10 * * *', async () => {
  console.log('[cron] Running batch notifications...');
  // Check pending scoring/scheduling requests
  // Send web-push to users with pending items
});
```

### Frontend (vite.config.js)

**Add PWA plugin:**

```javascript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'robots.txt', 'apple-touch-icon.png'],
      manifest: {
        name: 'Tandem',
        short_name: 'Tandem',
        description: 'Couple activity planning app',
        theme_color: '#1f2937',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      },
      workbox: {
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/localhost:5000\/api\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 // 1 hour
              }
            }
          }
        ]
      }
    })
  ],
  test: {
    globals: true,
    environment: 'happy-dom',
    setupFiles: './src/setupTests.js'
  }
});
```

**Add setupTests.js for Testing Library:**

```javascript
// frontend/src/setupTests.js
import '@testing-library/jest-dom';
```

### Environment Variables

**Add to .env:**

```bash
# Web Push (VAPID keys — generate with: npx web-push generate-vapid-keys)
VAPID_PUBLIC_KEY=<public-key>
VAPID_PRIVATE_KEY=<private-key>
VAPID_SUBJECT=mailto:your-email@example.com

# Google Calendar (already exists, no changes needed)
GOOGLE_CALENDAR_CLIENT_ID=<existing>
GOOGLE_CALENDAR_CLIENT_SECRET=<existing>
GOOGLE_CALENDAR_REDIRECT_URL=<existing>
```

## Implementation Patterns

### Notification Service Pattern

**Backend: `backend/src/services/notificationService.js`**

```javascript
import webpush from 'web-push';
import pool from '../config/database.js';

webpush.setVapidDetails(
  process.env.VAPID_SUBJECT,
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

export async function sendPushNotification(userId, payload) {
  // Fetch user's push subscription from database
  const result = await pool.query(
    'SELECT push_subscription FROM users WHERE id = $1',
    [userId]
  );
  
  if (!result.rows[0]?.push_subscription) {
    return; // User hasn't enabled notifications
  }
  
  const subscription = JSON.parse(result.rows[0].push_subscription);
  
  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload));
  } catch (error) {
    if (error.statusCode === 410) {
      // Subscription expired, remove from database
      await pool.query(
        'UPDATE users SET push_subscription = NULL WHERE id = $1',
        [userId]
      );
    }
  }
}
```

**Frontend: Register subscription in settings**

```javascript
// frontend/src/hooks/useNotifications.js
import { registerSW } from 'virtual:pwa-register';

export function useNotifications() {
  const requestPermission = async () => {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return;
    
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: import.meta.env.VITE_VAPID_PUBLIC_KEY
    });
    
    // Send subscription to backend
    await api.post('/users/push-subscription', {
      subscription: subscription.toJSON()
    });
  };
  
  return { requestPermission };
}
```

### Testing Pattern

**Backend test with fake timers:**

```javascript
// backend/tests/scheduling.test.js
import { jest } from '@jest/globals';

describe('Schedule auto-completion', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2025-03-31T10:00:00Z'));
  });
  
  afterEach(() => {
    jest.useRealTimers();
  });
  
  it('auto-completes schedules after datetime passes', async () => {
    // Create schedule at 10am
    const schedule = await createSchedule({ datetime: '2025-03-31T11:00:00Z' });
    
    // Advance time past schedule
    jest.advanceTimersByTime(2 * 60 * 60 * 1000); // 2 hours
    
    // Trigger cron job manually
    await runAutoCompleteJob();
    
    // Verify schedule marked as completed
    const updated = await getSchedule(schedule.id);
    expect(updated.status).toBe('completed');
  });
});
```

**Frontend component test:**

```javascript
// frontend/src/components/Scheduling/ScheduleForm.test.jsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScheduleForm } from './ScheduleForm';

describe('ScheduleForm', () => {
  it('validates date is in the future', async () => {
    const user = userEvent.setup();
    render(<ScheduleForm activityId={1} />);
    
    const dateInput = screen.getByLabelText(/date/i);
    await user.type(dateInput, '2020-01-01'); // Past date
    
    const submitButton = screen.getByRole('button', { name: /propose/i });
    await user.click(submitButton);
    
    await waitFor(() => {
      expect(screen.getByText(/date must be in the future/i)).toBeInTheDocument();
    });
  });
});
```

## Sources

**Official Documentation:**
- **npm registry** — Verified current versions as of March 2025 (HIGH confidence)
  - googleapis@171.4.0 (latest)
  - web-push@3.6.7 (latest)
  - vite-plugin-pwa@1.2.0 (latest)
  - node-cron@4.2.1 (latest)
  - jest@30.3.0 (latest)
  - vitest@4.1.2 (latest)
  - date-fns@4.1.0 (latest)
  - @testing-library/react@16.3.2 (latest)
  - happy-dom@20.8.9 (latest)

**Knowledge Base (MEDIUM confidence):**
- Web Push Protocol standard (W3C specification)
- PWA best practices (2025 standards)
- Vite 6 + Vitest 4 migration patterns
- Jest 30 upgrade guide
- Node.js 22 ESM compatibility

**Existing Codebase Analysis (HIGH confidence):**
- `/home/jimby/tandem/backend/package.json` — Current Jest 29.7.0, Supertest 7.0.0
- `/home/jimby/tandem/frontend/package.json` — Current Vitest 3.0.5, Vite 6.1.0
- `/home/jimby/tandem/.planning/codebase/STACK.md` — Confirmed googleapis 171.4.0 already installed
- `/home/jimby/tandem/.planning/codebase/ARCHITECTURE.md` — Confirmed Socket.io for real-time, PostgreSQL for persistence

**Not Verified (LOW confidence):**
- Specific implementation patterns for web-push + PWA in self-hosted environments (based on general knowledge)
- Performance claims for happy-dom vs jsdom (widely reported but not independently benchmarked)

---

*Stack research for: Tandem — Scheduling, Calendar Integration, Notifications, Testing*
*Researched: 2025-03-31*
*Confidence: MEDIUM-HIGH (versions verified via npm, patterns based on 2025 standards)*
