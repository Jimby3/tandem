# Tandem Rebuild — Design Spec

**Date:** 2026-04-07
**Status:** Approved

## Overview

Full rebuild of Tandem from scratch. The existing app works but grew piecemeal — large service files, no type safety, Redux complexity, unreliable notifications, and no test infrastructure. The rebuild addresses all of this with a cleaner stack and a fully rethought UI.

**Core value (unchanged):** Quickly agree on activities to do together without the "what do you want to do?" loop that kills spontaneity.

## Why Rebuild

- Codebase is messy and hard to change safely (large files, no tests, tangled state)
- Tech stack has accumulated complexity without discipline (Redux, disconnected frontend/backend)
- Notifications were never reliable — bolted on, not designed in
- UI grew piecemeal, not designed as a cohesive experience
- Remember feature is being dropped — not used enough to justify its weight

## Platform Decision

**PWA (Progressive Web App), not native iOS.**

Rationale:
- iOS 16.4+ supports Web Push notifications for installed PWAs — the only missing native capability is now solved
- No Apple Developer account cost, no App Store, no sideloading friction
- Updates deploy instantly — no re-signing, no 7-day expiry
- Works on any device on the home network
- The existing problems were codebase quality, not the PWA approach

Users install via Safari → Share → Add to Home Screen. The app gets a home screen icon, full-screen launch, and push notification support.

## Stack

| Layer | Choice | Reason |
|-------|--------|--------|
| Framework | SvelteKit + TypeScript | Single project for frontend + API, built-in reactivity replaces Redux, less boilerplate |
| Runtime | Node adapter (`@sveltejs/adapter-node`) | Self-hosted, same PM2 setup as current |
| Database | PostgreSQL in Docker | Stays — structured data, handles migrations well |
| Real-time | Socket.io | Bi-directional events, proven approach |
| Validation | Zod | TypeScript-native schema validation on all API inputs |
| Auth | JWT + PIN | Same approach, cleaner via SvelteKit `handle` hook |
| Styling | Tailwind CSS | Keep what works |
| Push | Web Push / VAPID | Built in from day one, not added later |

## Architecture

Single SvelteKit project — frontend pages, API endpoints, and server logic all in one codebase. One process instead of two.

```
tandem/
├── src/
│   ├── routes/
│   │   ├── (app)/           # Protected app routes (pages)
│   │   ├── api/             # REST API endpoints (+server.ts)
│   │   └── login/
│   ├── lib/
│   │   ├── server/          # Server-only code (never sent to browser)
│   │   │   ├── db/          # PostgreSQL pool + migrations
│   │   │   ├── services/    # Business logic per domain
│   │   │   └── push/        # VAPID / Web Push
│   │   ├── components/      # Svelte UI components
│   │   ├── stores/          # Svelte stores (replaces Redux)
│   │   └── types.ts         # Shared TypeScript types
├── static/
│   └── sw.js                # Service worker (push + PWA shell cache)
└── docker-compose.yml       # PostgreSQL only
```

**Real-time:** Socket.io server attached to the SvelteKit Node process via `src/hooks.server.ts`. Svelte stores subscribe to socket events directly — no thunk layer.

**Auth:** JWT in `Authorization` header. SvelteKit `handle` hook verifies token on every protected route and API call.

## Development Workflow

**Hot reloading:** Vite HMR handles all frontend changes (components, stores, styles) with zero server restart. Server file changes restart only the affected module. PostgreSQL connection pool survives module reloads.

**Database safety — three rules:**
1. `npm run dev` — starts the app, runs only pending migrations, never destructive
2. `npm run db:migrate` — runs pending migrations manually
3. `npm run db:reset` — drops everything and rebuilds (requires `--confirm` flag, dev only)

**Migration deduplication:** An `_migrations` table tracks every applied migration filename. On startup, only files not in this table are executed. Migrations never re-run.

**Docker volume:** PostgreSQL data lives in a named volume (`tandem_pg_data`). Data survives `docker compose down`, container restarts, and image rebuilds.

## Features

### Included

**Activities**
Create, edit, delete activities. Fields: title, description, tags, effort level, location type (Home/Out), duration, photo URL. Lifecycle: `scoring → ready → scheduled → done → archived`. Filter by tags, effort, location. Average score display. Deletion requests for partner-shared activities (partner must approve).

**Scoring**
Both partners score independently (1–10). Scores hidden until both submit. Activity advances to "ready to schedule" once both scored.

**Right Now Mode (Decision Engine)**
A generic, extensible decision engine. The Right Now tab is a launcher — you pick a mode, configure optional filters, and enter a shared swipe session. The engine handles all session mechanics: pairing items, real-time sync, voting, bracket advancement, and winner selection. Each mode plugs in independently.

Built-in modes at launch:
- **Activities** — swipe through your scored activity list with tag/effort/location filters
- **Watch Together** — browse your Plex library and swipe to pick something to watch

Each mode implements a TypeScript interface:
```typescript
interface DecisionMode {
  type: string                                    // unique identifier
  label: string                                   // "Pick an Activity", "Watch Together"
  icon: string
  fetchItems(filters?: unknown): Promise<DecisionItem[]>
  renderCard(item: DecisionItem): Component       // Svelte component
  onWinner(winner: DecisionItem): void            // what happens after a pick
}
```

New modes can be added by implementing this interface — the session engine, swipe UI, and bracket logic require no changes.

**Scheduling**
Propose a date/time for a ready activity. Partner accepts or declines from Requests tab. On acceptance: activity moves to "scheduled", event written to both Google Calendars. Either partner can cancel (returns to ready, calendar event deleted). Auto-completes when scheduled time passes. Countdown widget on Home screen.

**Google Calendar**
Write scheduled activities to both partners' Google Calendars on confirmation. Delete event on cancellation or completion. OAuth tokens stored per user, refresh automatically.

**Watch Together**
A built-in Decision Mode. Browses your Plex library and feeds items into the Right Now engine. Card renderer shows poster, title, year, rating. On winner: no lifecycle side effects (no scheduling, no scoring) — just a pick.

**Notifications**
Web Push built correctly from day one:
- VAPID keys in `.env`, generated once
- Service worker registered on first load
- iOS: prompt to add to home screen before requesting notification permission
- Push subscriptions stored per device in `push_subscriptions` table
- `notifications` table deduplicates — every push logged, never sent twice
- Immediate push: schedule proposals, acceptances, cancellations
- Daily digest: activities waiting to be scored

**Requests Tab**
All pending actions: activities to score, schedule proposals waiting on you, deletion requests. Outgoing sent requests section.

**Export / Backup**
Download all data as JSON from Settings. Restore from backup JSON.

**Settings**
PIN change, push notification opt-in/out, Google Calendar connect/disconnect, export/backup.

### Dropped

**Remember** — removed entirely. Not used enough to justify maintaining it.

## Navigation

4-tab bottom navigation. Settings accessible via gear icon on Home (not a tab).

```
[ Home ]  [ Activities ]  [ Requests ]  [ Right Now ]
```

Every tab is visited frequently. Settings is not.

## Home Screen

**If an activity is scheduled:**
- Countdown widget dominates the top half — activity name, time remaining, date
- Warm, prominent, makes the app feel alive

**If nothing is scheduled:**
- Warm empty state with prominent Right Now button
- Nudge: "5 activities ready to schedule"

**Always below the fold:**
- Pending requests nudge if partner is waiting ("Jamie is waiting on 2 scores")
- Recently completed activities — last 2–3, small cards

**Gear icon** (top-right) → Settings.

## UI Design Direction

**Warm and tactile.** Feels personal, made for the two of you — not a generic productivity app. Rounded cards, soft shadows, cozy dark mode. A bit of personality without being loud. Reference point: Notion warmth with couples-app intimacy.

## Data Model

```sql
users
  id, username, pin_hash, google_calendar_token, created_at

activities
  id, title, description, effort_level, location_type,
  duration_minutes, photo_url, status, privacy,
  created_by, created_at, updated_at

tags
  id, name

activity_tags
  activity_id, tag_id

scores
  id, activity_id, user_id, score, created_at

schedules
  id, activity_id, proposed_by, proposed_time, status,
  proposer_calendar_event_id, partner_calendar_event_id, created_at

deletion_requests
  id, activity_id, requested_by, status, created_at

decision_sessions
  id, mode (string — e.g. "activities", "watch"), filters (jsonb), status, created_at

decision_items
  id, session_id, mode, item_id (nullable), item_data (jsonb), round, votes
  -- item_id: FK to activities.id for activity mode, null for other modes
  -- item_data: mode-specific snapshot (plex metadata, activity snapshot, etc.)
  -- jsonb allows each mode to store what it needs without schema changes

push_subscriptions
  id, user_id, subscription_json, created_at

notifications
  id, user_id, type, payload, sent_at

_migrations
  filename, applied_at
```

## Real-time Events

Socket.io scoped to both users. Key events:

- `activityCreated`, `activityUpdated`, `activityDeleted`
- `scheduleProposed`, `scheduleConfirmed`, `scheduleCancelled`, `scheduleAutoCompleted`
- `scoreCast`
- `decisionSessionUpdated`, `decisionVoteCast`, `decisionSessionComplete`

Svelte stores subscribe directly: `socket.on('event', () => store.update(...))`. No thunk layer.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Remember drawer | Dropped — not used enough |
| Native iOS app | PWA covers all needs, iOS 16.4+ supports web push |
| App Store distribution | Self-hosted PWA is sufficient |
| Multi-user / multi-couple | Two users only, always |
| Photo uploads | Links only — avoids storage complexity |
| Apple/Outlook calendar | Google Calendar only for v1 |
| Offline-first sync | Shell caches for fast load; full offline sync deferred |
| Analytics | No surveillance, just utility |

## Key Decisions

| Decision | Rationale |
|----------|-----------|
| SvelteKit over React + Express | Single project, built-in reactivity, less boilerplate, better fit for a solo-maintained small app |
| Drop Redux | Svelte stores replace it entirely with less code and less cognitive overhead |
| PWA over native iOS | iOS 16.4+ web push closes the only gap; no distribution friction |
| Notifications designed in from day one | Current app's biggest reliability failure — built correctly this time |
| Named Docker volume | Prevents accidental data loss during development |
| Migration dedup table | `npm run dev` can never destroy data |
| Drop Remember | Reduces scope to what's actually used |
