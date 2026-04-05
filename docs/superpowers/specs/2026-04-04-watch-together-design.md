# Watch Together — Design Spec

**Date:** 2026-04-04
**Feature:** Add a "Watch" mode to the existing Right Now / Decide tab in Tandem, letting both partners swipe on Plex library content and agree on something to watch using the same session mechanic as activity selection.

---

## Overview

Extend the existing tinder/session infrastructure to support a second session type: **Watch**. When starting a session, users choose between Activity mode (existing behavior) or Watch mode (pulls from Plex). The swipe → finalists → tournament → winner flow is identical in both modes. Plex is the sole source of watch content — no wishlist, no external metadata APIs.

---

## Architecture

### Navigation

- Rename the "Right Now" tab to **"Decide"**
- No tab count change — still 5 tabs (Activities, Requests, Schedule, Decide, More)
- Route stays `/tinder`; the page and slice are renamed internally

### Session Flow

1. User opens Decide tab → sees mode picker: **Activity** or **Watch**
2. Choosing Watch shows watch-specific filters (type, genre, max duration)
3. Session creation sends `session_type: 'watch'` to the backend
4. Backend queries Plex, upserts results into `watch_items`, seeds the session
5. Both users swipe on media cards (poster-forward design)
6. Finalists → tournament → winner — identical to activity sessions

### Backend Services

- **`plexService.js`** — queries Plex HTTP API at session creation time, maps results to `watch_items` rows (upsert by `plex_id`), returns filtered subset to seed the session
- Plex provides all metadata: title, genres, duration, summary, type (movie/show), and poster thumb path. Plex poster paths are relative (e.g. `/library/metadata/12345/thumb`) — `plexService` constructs the full URL as `{PLEX_URL}{thumbPath}?X-Plex-Token={PLEX_TOKEN}` before storing to `watch_items.poster_url`
- No TMDB, no wishlist

### Config

Two new environment variables in `.env`:
```
PLEX_URL=http://localhost:32400
PLEX_TOKEN=your_token_here
```

Misconfigured Plex fails fast at session creation with a clear error message.

---

## Data Model

### New table: `watch_items`

Plex library cache. Populated/updated at Watch session creation time.

```sql
CREATE TABLE watch_items (
  id               SERIAL PRIMARY KEY,
  plex_id          VARCHAR(255) UNIQUE NOT NULL,
  title            VARCHAR(255) NOT NULL,
  type             VARCHAR(20) NOT NULL,         -- 'movie' | 'show'
  poster_url       TEXT,
  summary          TEXT,
  genres           TEXT[],
  duration_minutes INTEGER,
  year             INTEGER,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Changes to `tinder_sessions`

Add `session_type` column:
```sql
ALTER TABLE tinder_sessions
  ADD COLUMN session_type VARCHAR(20) NOT NULL DEFAULT 'activity';
  -- values: 'activity' | 'watch'
```

### Changes to `tinder_session_activities`

Add nullable `watch_item_id` FK — exactly one of `activity_id` or `watch_item_id` is set per row:
```sql
ALTER TABLE tinder_session_activities
  ADD COLUMN watch_item_id INTEGER REFERENCES watch_items(id);
```

Existing activity session queries are untouched — they always join on `activity_id`.

---

## API

### New endpoint

`GET /watch/library` — queries Plex and returns available genres and content types for filter population:
```json
{
  "types": ["movie", "show"],
  "genres": ["Action", "Comedy", "Drama", "..."]
}
```

### Extended endpoint

`POST /tinder` — accepts optional `session_type: 'watch'` and watch-specific filters:
```json
{
  "session_type": "watch",
  "filters": {
    "type": "movie",          // 'movie' | 'show' | null (both)
    "genres": ["Action"],     // optional
    "max_duration": 120       // optional, minutes
  }
}
```

All other tinder routes (`/join`, `/vote`, `/done`, `/tournament/*`, `/cancel`) are unchanged — they operate on session ID and are type-agnostic.

---

## Frontend Changes

### `TinderPage.jsx` / `SessionLobby.jsx`

- Mode picker at the top of the lobby: **Activity** | **Watch**
- Activity mode: existing filter UI unchanged
- Watch mode: type selector (Movies / Shows / Both), genre multi-select (from `GET /watch/library`), optional max duration

### `SwipeCard.jsx`

Add a media variant triggered by `session_type === 'watch'`. Media card shows:
- Poster image (prominent, top half of card)
- Title, year, type badge (Movie / Show)
- Genre tags
- Duration

Activity card layout unchanged.

### `tinderSlice.js`

- Add `sessionType` to slice state (`'activity'` | `'watch'`)
- Session items array stays as `session.activities` for compatibility — watch sessions populate it with watch item rows instead of activity rows
- Phase state machine (idle → lobby → swiping → waiting_partner → finalists → tournament → results) unchanged

---

## Error Handling

| Scenario | Behavior |
|---|---|
| Plex unreachable at session creation | Return 503 with message "Can't reach Plex — is it running?" |
| No items match filters | Return 400 with message "No content matches those filters" |
| Missing `PLEX_URL` / `PLEX_TOKEN` | Fail fast at session creation with clear server log |

---

## Testing

- **Backend:** Unit tests for `plexService` (mock Plex HTTP responses for movies and shows). Extended `tinderService` tests covering watch session creation, vote, and completion.
- **Frontend:** New test for `SwipeCard` media variant. Existing activity swipe tests unchanged.
- No integration tests against real Plex (environment-specific).

---

## Out of Scope

- Wishlist / manual media entries
- TMDB or any external metadata API
- Watch history tracking (Plex handles this)
- More than two users
