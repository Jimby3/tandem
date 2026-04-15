# Tandem Fixes: Thumbnail Proxy, DateTime Overflow, Seed Accounts

**Date:** 2026-04-14  
**Status:** Approved

## Overview

Three independent fixes:
1. Server-side proxy for Plex thumbnail images so they load on any device (not just localhost)
2. CSS fix for datetime-local input overflow on small phones in landscape
3. Update seed accounts from alice/bob to jimmy/jenna

---

## 1. Watch Together — Thumbnail Proxy

### Problem

`buildThumbUrl()` in `src/lib/server/services/plex.ts` embeds `PLEX_URL` (e.g. `http://localhost:32400`) directly into `thumb_url`. Decision items store this URL and `WatchCardRenderer.svelte` renders it as an `<img src>`. On other devices (phone via Tailscale), `localhost` doesn't resolve so poster images fail to load.

### Design

**New route:** `GET /api/plex/thumb`

- File: `src/routes/api/plex/thumb/+server.ts`
- Query param: `path` — a Plex library path (e.g. `/library/metadata/123/thumb`)
- Requires authenticated session (`locals.user`); returns 401 if not logged in
- Validates `path`: must be a non-empty string starting with `/`; returns 400 otherwise
- Fetches `${PLEX_URL}${path}?X-Plex-Token=...` server-side
- Streams the response body back to the client with the original `Content-Type` header
- Returns 502 if Plex is unreachable or returns a non-OK status

**`buildThumbUrl()` change** (`src/lib/server/services/plex.ts`):

Before:
```
return `${base}${path}?X-Plex-Token=${encodeURIComponent(token)}`;
```

After:
```
return `/api/plex/thumb?path=${encodeURIComponent(thumbPath)}`;
```

The Plex token is never sent to the client. Decision items are always created fresh per session, so there are no stale stored URLs to migrate.

**`WatchCardRenderer.svelte`** — no changes needed; it already renders `src={thumbUrl}`.

**Error handling:**
- `path` missing or not starting with `/` → 400
- Plex unreachable / non-OK → 502 with `{ error: string }`
- User not authenticated → 401

---

## 2. DateTime Picker Overflow

### Problem

The `<input type="datetime-local">` in the "Propose a schedule" section (`src/routes/(app)/activities/[id]/+page.svelte:239`) can overflow off-screen on small phones in landscape mode.

### Design

Add `max-w-full` to the input's Tailwind class list. This ensures the input cannot grow wider than its containing block regardless of the native widget's intrinsic sizing behaviour.

**File:** `src/routes/(app)/activities/[id]/+page.svelte` line ~239

Change:
```
class="w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
```
To:
```
class="w-full max-w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 text-stone-100 focus:border-warm-400 focus:outline-none"
```

---

## 3. Seed Accounts

### Problem

The seed script uses placeholder usernames alice/bob. The real users are jimmy (PIN 4233) and jenna (PIN 6464).

### Design

**File:** `scripts/seed-users.ts`

Change `LOCAL_SEED_USERS`:
```ts
// Before
{ username: 'alice', pin: '1234' },
{ username: 'bob', pin: '5678' }

// After
{ username: 'jimmy', pin: '4233' },
{ username: 'jenna', pin: '6464' }
```

**File:** `src/lib/server/db/seed-users.test.ts` — update any references to alice/bob to match jimmy/jenna.

After code change: run `npm run db:seed` to create the accounts in the local DB.

---

## Files Changed

| File | Change |
|------|--------|
| `src/routes/api/plex/thumb/+server.ts` | New — proxy route |
| `src/lib/server/services/plex.ts` | Update `buildThumbUrl()` |
| `src/routes/(app)/activities/[id]/+page.svelte` | Add `max-w-full` to datetime input |
| `scripts/seed-users.ts` | Update usernames/PINs |
| `src/lib/server/db/seed-users.test.ts` | Update username references |
