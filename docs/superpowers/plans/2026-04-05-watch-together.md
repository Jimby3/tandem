# Watch Together Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Watch mode to the Decide (Right Now) tab in Tandem that lets both partners swipe on Plex library content using the existing tinder session infrastructure.

**Architecture:** The existing `tinder_sessions` / `tinder_session_activities` tables are extended with a `session_type` column and a nullable `watch_item_id` FK. A new `plexService.js` syncs the Plex library into a `watch_items` cache table at Watch session creation time. The swipe → finalists → tournament → winner flow is unchanged; only the data source and card rendering differ.

**Tech Stack:** Node.js 22 (native `fetch`), Express, PostgreSQL, React 18, Redux Toolkit, Tailwind CSS, Plex HTTP API

---

## File Map

**New files:**
- `backend/src/db/migrations/021_watch_items.sql` — DB schema changes
- `backend/src/services/plexService.js` — Plex API integration and watch_items sync
- `backend/src/controllers/watchController.js` — GET /watch/library handler
- `backend/src/routes/watch.js` — watch routes
- `backend/tests/plexService.test.js` — plexService unit tests
- `frontend/src/services/watchApi.js` — frontend API calls for watch feature

**Modified files:**
- `.env.example` — add PLEX_URL, PLEX_TOKEN
- `backend/src/config/env.js` — add plex config block
- `backend/src/services/tinderService.js` — extend createSession, getSession, joinSession, startTournament, completeSession for watch type
- `backend/src/controllers/tinderController.js` — pass session_type from request body
- `backend/src/app.js` — mount /watch router
- `frontend/src/components/Common/Navigation.jsx` — rename "Right Now" → "Decide"
- `frontend/src/store/slices/tinderSlice.js` — add sessionType state, update createTinderSession
- `frontend/src/components/TinderMode/SessionLobby.jsx` — add mode picker + watch filters
- `frontend/src/components/TinderMode/SwipeCard.jsx` — add media card variant
- `frontend/src/pages/TinderPage.jsx` — pass sessionType to SwipeCard

---

## Task 1: DB Migration

**Files:**
- Create: `backend/src/db/migrations/021_watch_items.sql`

- [ ] **Step 1: Write migration SQL**

```sql
-- 021_watch_items.sql
CREATE TABLE watch_items (
  id               SERIAL PRIMARY KEY,
  plex_id          VARCHAR(255) UNIQUE NOT NULL,
  title            VARCHAR(255) NOT NULL,
  type             VARCHAR(20) NOT NULL,
  poster_url       TEXT,
  summary          TEXT,
  genres           TEXT[] DEFAULT '{}',
  duration_minutes INTEGER,
  year             INTEGER,
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE tinder_sessions
  ADD COLUMN session_type VARCHAR(20) NOT NULL DEFAULT 'activity';

ALTER TABLE tinder_session_activities
  ADD COLUMN watch_item_id INTEGER REFERENCES watch_items(id);
```

- [ ] **Step 2: Run migration**

```bash
cd /home/jimby/tandem/backend && npm run migrate
```

Expected output: `✓ 021_watch_items.sql` followed by `Migrations complete. 1 migration(s) applied.`

- [ ] **Step 3: Commit**

```bash
cd /home/jimby/tandem
git add backend/src/db/migrations/021_watch_items.sql
git commit -m "feat: add watch_items table and extend tinder session schema for watch support"
```

---

## Task 2: Plex Config + Service

**Files:**
- Modify: `.env.example`
- Modify: `backend/src/config/env.js`
- Create: `backend/src/services/plexService.js`
- Create: `backend/tests/plexService.test.js`

- [ ] **Step 1: Write the failing tests**

```js
// backend/tests/plexService.test.js
import { getLibraryMeta, syncAndFilter } from '../src/services/plexService.js';

// Silence pool noise in tests
import pool from '../src/config/database.js';

beforeAll(() => {
  process.env.PLEX_URL = 'http://plex.test';
  process.env.PLEX_TOKEN = 'test-token';
});

afterAll(async () => {
  await pool.end();
});

const mockSections = {
  MediaContainer: {
    Directory: [
      { key: '1', type: 'movie', title: 'Movies' },
      { key: '2', type: 'show', title: 'TV Shows' },
    ],
  },
};

const mockMovieGenres = {
  MediaContainer: { Directory: [{ title: 'Action' }, { title: 'Comedy' }] },
};

const mockShowGenres = {
  MediaContainer: { Directory: [{ title: 'Drama' }, { title: 'Action' }] },
};

const mockMovieItems = {
  MediaContainer: {
    Metadata: [
      {
        ratingKey: 'plex-1',
        title: 'Test Movie',
        type: 'movie',
        summary: 'A test movie',
        year: 2020,
        duration: 7200000,
        thumb: '/library/metadata/plex-1/thumb/1',
        Genre: [{ tag: 'Action' }],
      },
    ],
  },
};

function mockFetch(...responses) {
  let call = 0;
  global.fetch = jest.fn(() => {
    const body = responses[call++] || responses[responses.length - 1];
    return Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
  });
}

describe('getLibraryMeta', () => {
  it('returns available types and merged genres from all sections', async () => {
    mockFetch(mockSections, mockMovieGenres, mockShowGenres);
    const meta = await getLibraryMeta();
    expect(meta.types).toEqual(['movie', 'show']);
    expect(meta.genres).toContain('Action');
    expect(meta.genres).toContain('Drama');
    expect(meta.genres).toContain('Comedy');
    // Genres should be sorted and deduplicated
    expect(meta.genres.filter((g) => g === 'Action').length).toBe(1);
    expect(meta.genres).toEqual([...meta.genres].sort());
  });

  it('throws 503 when Plex is unreachable', async () => {
    global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 503 }));
    await expect(getLibraryMeta()).rejects.toMatchObject({ statusCode: 503 });
  });
});

describe('syncAndFilter', () => {
  it('upserts items and returns filtered watch items', async () => {
    mockFetch(mockSections, mockMovieItems, { MediaContainer: { Metadata: [] } });
    const items = await syncAndFilter({ type: 'movie' });
    expect(Array.isArray(items)).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd /home/jimby/tandem/backend && npm test -- --testPathPattern=plexService 2>&1 | tail -20
```

Expected: `FAIL` — cannot find module `../src/services/plexService.js`

- [ ] **Step 3: Add Plex to .env.example**

Add to the bottom of `/home/jimby/tandem/.env.example`:

```
# Plex Media Server (for Watch Together feature)
PLEX_URL=http://localhost:32400
PLEX_TOKEN=your_plex_token_here
```

To find your Plex token: sign into Plex Web, open any media item, click the three-dot menu → "Get Info" → "View XML". The token is in the URL as `X-Plex-Token=...`.

- [ ] **Step 4: Add plex config to env.js**

In `backend/src/config/env.js`, add a `plex` block inside the exported `config` object (after the `autoBackup` block):

```js
  plex: {
    url: (process.env.PLEX_URL || '').trim(),
    token: (process.env.PLEX_TOKEN || '').trim(),
  },
```

- [ ] **Step 5: Implement plexService.js**

```js
// backend/src/services/plexService.js
import pool from '../config/database.js';
import { config } from '../config/env.js';

function plexHeaders() {
  return { Accept: 'application/json', 'X-Plex-Token': config.plex.token };
}

async function fetchPlex(path) {
  const url = `${config.plex.url}${path}`;
  const res = await fetch(url, { headers: plexHeaders() });
  if (!res.ok) {
    const err = new Error('Plex request failed — is Plex running?');
    err.statusCode = 503;
    throw err;
  }
  return res.json();
}

/**
 * Returns available content types and genres from Plex library sections.
 * Uses the lightweight /genre endpoint — does not sync all items.
 */
export async function getLibraryMeta() {
  const data = await fetchPlex('/library/sections');
  const sections = data.MediaContainer.Directory || [];
  const movieSections = sections.filter((s) => s.type === 'movie');
  const showSections = sections.filter((s) => s.type === 'show');

  const types = [];
  if (movieSections.length) types.push('movie');
  if (showSections.length) types.push('show');

  const genreSet = new Set();
  for (const section of [...movieSections, ...showSections]) {
    const genreData = await fetchPlex(`/library/sections/${section.key}/genre`);
    const genres = genreData.MediaContainer.Directory || [];
    genres.forEach((g) => genreSet.add(g.title));
  }

  return { types, genres: [...genreSet].sort() };
}

/**
 * Syncs matching Plex library items into watch_items, then returns a
 * random subset of up to 20 items matching the provided filters.
 * @param {{ type?: 'movie'|'show', genres?: string[], max_duration?: number }} filters
 */
export async function syncAndFilter(filters = {}) {
  if (!config.plex.url || !config.plex.token) {
    const err = new Error('Plex is not configured — set PLEX_URL and PLEX_TOKEN');
    err.statusCode = 503;
    throw err;
  }

  const data = await fetchPlex('/library/sections');
  const sections = data.MediaContainer.Directory || [];

  let targetSections = sections.filter((s) => s.type === 'movie' || s.type === 'show');
  if (filters.type) {
    targetSections = targetSections.filter((s) => s.type === filters.type);
  }

  // Sync all items from matching sections into watch_items
  for (const section of targetSections) {
    const itemData = await fetchPlex(`/library/sections/${section.key}/all`);
    const items = itemData.MediaContainer.Metadata || [];

    for (const item of items) {
      const posterUrl = item.thumb
        ? `${config.plex.url}${item.thumb}?X-Plex-Token=${config.plex.token}`
        : null;
      const genres = (item.Genre || []).map((g) => g.tag);
      const durationMinutes = item.duration ? Math.round(item.duration / 60000) : null;

      await pool.query(
        `INSERT INTO watch_items (plex_id, title, type, poster_url, summary, genres, duration_minutes, year, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
         ON CONFLICT (plex_id) DO UPDATE SET
           title = EXCLUDED.title, type = EXCLUDED.type, poster_url = EXCLUDED.poster_url,
           summary = EXCLUDED.summary, genres = EXCLUDED.genres,
           duration_minutes = EXCLUDED.duration_minutes, year = EXCLUDED.year,
           updated_at = CURRENT_TIMESTAMP`,
        [item.ratingKey, item.title, item.type, posterUrl, item.summary || null, genres, durationMinutes, item.year || null]
      );
    }
  }

  // Query synced items with filters applied, random order, limit 20
  const params = [];
  const conditions = [];

  if (filters.type) {
    params.push(filters.type);
    conditions.push(`type = $${params.length}`);
  }
  if (filters.genres && filters.genres.length > 0) {
    params.push(filters.genres);
    conditions.push(`genres && $${params.length}::text[]`);
  }
  if (filters.max_duration) {
    params.push(Number(filters.max_duration));
    conditions.push(`(duration_minutes IS NULL OR duration_minutes <= $${params.length})`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.map((c) => `(${c})`).join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT * FROM watch_items ${where} ORDER BY RANDOM() LIMIT 20`,
    params
  );

  if (result.rows.length === 0) {
    const err = new Error('No content matches those filters');
    err.statusCode = 400;
    throw err;
  }

  return result.rows;
}
```

- [ ] **Step 6: Run tests to verify they pass**

```bash
cd /home/jimby/tandem/backend && npm test -- --testPathPattern=plexService 2>&1 | tail -20
```

Expected: `PASS` — all 3 tests pass

- [ ] **Step 7: Commit**

```bash
cd /home/jimby/tandem
git add .env.example backend/src/config/env.js backend/src/services/plexService.js backend/tests/plexService.test.js
git commit -m "feat: add plexService for Plex library sync and filtering"
```

---

## Task 3: Watch Library Endpoint

**Files:**
- Create: `backend/src/controllers/watchController.js`
- Create: `backend/src/routes/watch.js`
- Modify: `backend/src/app.js`

- [ ] **Step 1: Create watchController.js**

```js
// backend/src/controllers/watchController.js
import { getLibraryMeta } from '../services/plexService.js';
import { config } from '../config/env.js';

export async function library(req, res, next) {
  try {
    if (!config.plex.url || !config.plex.token) {
      return res.status(503).json({ error: 'Plex is not configured on this server' });
    }
    const meta = await getLibraryMeta();
    return res.json(meta);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}
```

- [ ] **Step 2: Create routes/watch.js**

```js
// backend/src/routes/watch.js
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { library } from '../controllers/watchController.js';

const router = Router();
router.use(authenticateToken);
router.get('/library', library);
export default router;
```

- [ ] **Step 3: Mount the watch router in app.js**

In `backend/src/app.js`, add the import after the existing tinder import:

```js
import watchRouter from './routes/watch.js';
```

Then add the route mount after `app.use('/tinder', tinderRouter);`:

```js
app.use('/watch', watchRouter);
```

- [ ] **Step 4: Restart backend and verify endpoint**

```bash
cd /home/jimby/tandem && ./tandem.sh restart
```

Then test (requires PLEX_URL and PLEX_TOKEN set in .env):

```bash
# Get a token first
TOKEN=$(curl -s -X POST http://localhost:5000/auth/login -H "Content-Type: application/json" -d '{"username":"YOUR_USERNAME","pin":"YOUR_PIN"}' | jq -r '.token')
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:5000/watch/library | jq .
```

Expected: `{ "types": ["movie", "show"], "genres": ["Action", ...] }`

- [ ] **Step 5: Commit**

```bash
cd /home/jimby/tandem
git add backend/src/controllers/watchController.js backend/src/routes/watch.js backend/src/app.js
git commit -m "feat: add GET /watch/library endpoint for Plex content type and genre discovery"
```

---

## Task 4: Extend tinderService for Watch Sessions

**Files:**
- Modify: `backend/src/services/tinderService.js`

The changes touch five functions: `createSession`, `getSession`, `joinSession`, `startTournament`, and `completeSession`.

- [ ] **Step 1: Add plexService import to tinderService.js**

At the top of `backend/src/services/tinderService.js`, after the pool import line, add:

```js
import { syncAndFilter } from './plexService.js';
```

- [ ] **Step 2: Update `createSession` signature and logic**

Change the function signature to accept `sessionType` and branch the session population:

```js
// Replace the existing createSession function entirely:
export async function createSession(userId, filters = {}, sessionType = 'activity') {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sessionResult = await client.query(
      `INSERT INTO tinder_sessions (created_by_user_id, status, filters, session_type)
       VALUES ($1, 'Waiting', $2, $3)
       RETURNING *`,
      [userId, JSON.stringify(filters), sessionType]
    );
    const session = sessionResult.rows[0];

    if (sessionType === 'watch') {
      // Import is at the top of the file — add this import at the top:
      // import { syncAndFilter } from './plexService.js';
      const watchItems = await syncAndFilter(filters);
      for (const item of watchItems) {
        await client.query(
          `INSERT INTO tinder_session_activities (session_id, watch_item_id, round)
           VALUES ($1, $2, 1)`,
          [session.id, item.id]
        );
      }
      await client.query('COMMIT');
      session.activities = watchItems;
      return session;
    }

    // ── Activity session (existing logic) ────────────────────────────────────
    const params = [userId];
    const conditions = [
      `(a.privacy = 'Shared' OR a.created_by_user_id = $1)`,
      `a.status NOT IN ('Archived', 'Scheduled')`,
    ];

    if (filters.effort_level) {
      params.push(filters.effort_level);
      conditions.push(`a.effort_level = $${params.length}`);
    }

    if (filters.location_type) {
      params.push(filters.location_type);
      conditions.push(`a.location_type = $${params.length}`);
    }

    if (filters.max_distance != null) {
      params.push(filters.max_distance);
      conditions.push(`(a.distance_miles IS NULL OR a.distance_miles <= $${params.length})`);
    }

    if (filters.tags && filters.tags.length > 0) {
      params.push(filters.tags);
      conditions.push(
        `a.id IN (
           SELECT at2.activity_id
           FROM activity_tags at2
           JOIN tags t2 ON t2.id = at2.tag_id
           WHERE t2.name = ANY($${params.length}::text[])
         )`
      );
    }

    const where = conditions.map((c) => `(${c})`).join(' AND ');
    const activitiesResult = await client.query(
      `SELECT a.id, a.title, a.description, a.effort_level, a.location_type,
              a.distance_miles, a.duration_minutes,
              COALESCE(tag_agg.tags, '[]'::json) AS tags
       FROM activities a
       LEFT JOIN (
         SELECT activity_id, COALESCE(json_agg(t.name ORDER BY t.name), '[]'::json) AS tags
         FROM activity_tags at_sub JOIN tags t ON t.id = at_sub.tag_id
         GROUP BY activity_id
       ) tag_agg ON tag_agg.activity_id = a.id
       WHERE ${where}
       ORDER BY RANDOM()
       LIMIT 20`,
      params
    );

    for (let i = 0; i < activitiesResult.rows.length; i++) {
      await client.query(
        `INSERT INTO tinder_session_activities (session_id, activity_id, round)
         VALUES ($1, $2, 1)`,
        [session.id, activitiesResult.rows[i].id]
      );
    }

    await client.query('COMMIT');
    session.activities = activitiesResult.rows;
    return session;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
```

- [ ] **Step 3: Update `getSession` to handle watch items**

Replace the `activitiesResult` query inside `getSession` with a conditional:

```js
// Inside getSession, replace the activitiesResult query and session.activities assignment:
let activitiesResult;
if (session.session_type === 'watch') {
  activitiesResult = await pool.query(
    `SELECT wi.id, wi.title, wi.summary AS description, wi.type, wi.genres,
            wi.duration_minutes, wi.poster_url, wi.year,
            tsa.id AS tsa_id, tsa.round, tsa.user1_vote, tsa.user2_vote, tsa.final_score
     FROM tinder_session_activities tsa
     JOIN watch_items wi ON wi.id = tsa.watch_item_id
     WHERE tsa.session_id = $1
     ORDER BY tsa.id`,
    [sessionId]
  );
} else {
  activitiesResult = await pool.query(
    `SELECT a.id, a.title, a.description, a.effort_level, a.location_type,
            a.distance_miles, a.duration_minutes,
            tsa.id AS tsa_id, tsa.round, tsa.user1_vote, tsa.user2_vote, tsa.final_score,
            (
              SELECT COALESCE(json_agg(t.name ORDER BY t.name), '[]'::json)
              FROM activity_tags at_sub JOIN tags t ON t.id = at_sub.tag_id
              WHERE at_sub.activity_id = a.id
            ) AS tags
     FROM tinder_session_activities tsa
     JOIN activities a ON a.id = tsa.activity_id
     WHERE tsa.session_id = $1
     ORDER BY tsa.id`,
    [sessionId]
  );
}
session.activities = activitiesResult.rows;
```

- [ ] **Step 4: Update `joinSession` to handle watch items**

Replace the `activitiesResult` query inside `joinSession` (after the status update) with a conditional:

```js
// Inside joinSession, replace the activitiesResult query and session.activities assignment:
let joinActivitiesResult;
if (session.session_type === 'watch') {
  joinActivitiesResult = await pool.query(
    `SELECT wi.id, wi.title, wi.summary AS description, wi.type, wi.genres,
            wi.duration_minutes, wi.poster_url, wi.year,
            tsa.id AS tsa_id, tsa.round, tsa.user1_vote, tsa.user2_vote
     FROM tinder_session_activities tsa
     JOIN watch_items wi ON wi.id = tsa.watch_item_id
     WHERE tsa.session_id = $1
     ORDER BY tsa.id`,
    [sessionId]
  );
} else {
  joinActivitiesResult = await pool.query(
    `SELECT a.id, a.title, a.description, a.effort_level, a.location_type,
            a.distance_miles, a.duration_minutes,
            tsa.id AS tsa_id, tsa.round, tsa.user1_vote, tsa.user2_vote
     FROM tinder_session_activities tsa
     JOIN activities a ON a.id = tsa.activity_id
     WHERE tsa.session_id = $1
     ORDER BY tsa.id`,
    [sessionId]
  );
}
session.activities = joinActivitiesResult.rows;
return session;
```

- [ ] **Step 5: Fix `startTournament` to use COALESCE for item IDs**

In `startTournament`, replace the finalistsResult query:

```js
// Replace:
//   SELECT tsa.activity_id FROM tinder_session_activities tsa WHERE ...
// With:
const finalistsResult = await client.query(
  `SELECT COALESCE(tsa.activity_id, tsa.watch_item_id) AS item_id
   FROM tinder_session_activities tsa
   WHERE tsa.session_id = $1
     AND (tsa.user1_vote = 'yes' OR tsa.user2_vote = 'yes')
   ORDER BY RANDOM()`,
  [sessionId]
);
const ids = finalistsResult.rows.map((r) => r.item_id);
```

- [ ] **Step 6: Fix `completeSession` winner query for watch sessions**

In `completeSession`, replace the `winnerResult` query with a conditional:

```js
// Replace the single winnerResult query with:
const sessionForWinner = await client.query('SELECT session_type FROM tinder_sessions WHERE id = $1', [sessionId]);
const isWatch = sessionForWinner.rows[0]?.session_type === 'watch';

const winnerResult = await client.query(
  isWatch
    ? `SELECT tsa.*, wi.title
       FROM tinder_session_activities tsa
       JOIN watch_items wi ON wi.id = tsa.watch_item_id
       WHERE tsa.session_id = $1
         AND (tsa.user1_vote = 'yes' OR tsa.user2_vote = 'yes')
       ORDER BY tsa.final_score DESC NULLS LAST
       LIMIT 1`
    : `SELECT tsa.*, a.title
       FROM tinder_session_activities tsa
       JOIN activities a ON a.id = tsa.activity_id
       WHERE tsa.session_id = $1
         AND (tsa.user1_vote = 'yes' OR tsa.user2_vote = 'yes')
       ORDER BY tsa.final_score DESC NULLS LAST
       LIMIT 1`,
  [sessionId]
);
```

- [ ] **Step 7: Run existing tinder tests to verify nothing is broken**

```bash
cd /home/jimby/tandem/backend && npm test -- --testPathPattern=tinder 2>&1 | tail -30
```

Expected: all existing tinder tests still pass

- [ ] **Step 8: Commit**

```bash
cd /home/jimby/tandem
git add backend/src/services/tinderService.js
git commit -m "feat: extend tinderService to support watch session type with Plex items"
```

---

## Task 5: Extend tinderController

**Files:**
- Modify: `backend/src/controllers/tinderController.js`

- [ ] **Step 1: Pass session_type through the create handler**

Replace the `create` function:

```js
export async function create(req, res, next) {
  try {
    const sessionType = req.body.session_type || 'activity';
    const session = await createSession(req.user.id, req.body.filters || {}, sessionType);
    const io = req.app.get('io');
    broadcastToAll(io, 'tinderSessionCreated', session);
    return res.status(201).json(session);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}
```

- [ ] **Step 2: Restart backend and run a quick smoke test**

```bash
cd /home/jimby/tandem && ./tandem.sh restart
```

- [ ] **Step 3: Commit**

```bash
cd /home/jimby/tandem
git add backend/src/controllers/tinderController.js
git commit -m "feat: pass session_type from request body in tinder create controller"
```

---

## Task 6: Frontend — Slice + Watch API

**Files:**
- Create: `frontend/src/services/watchApi.js`
- Modify: `frontend/src/store/slices/tinderSlice.js`

- [ ] **Step 1: Create watchApi.js**

```js
// frontend/src/services/watchApi.js
import api from './api';

export const getWatchLibrary = () => api.get('/watch/library');
```

- [ ] **Step 2: Update tinderSlice initialState to include sessionType**

In `frontend/src/store/slices/tinderSlice.js`, update `initialState`:

```js
const initialState = {
  session: null,
  currentIndex: 0,
  phase: 'idle',
  sessionType: 'activity', // 'activity' | 'watch'
  loading: false,
  error: null,
};
```

- [ ] **Step 3: Update createTinderSession thunk to accept sessionType**

Replace the existing `createTinderSession` thunk:

```js
export const createTinderSession = createAsyncThunk('tinder/create', async ({ filters, sessionType = 'activity' }, { getState, rejectWithValue }) => {
  try {
    const res = await api.post('/tinder', { filters, session_type: sessionType });
    return { session: res.data, userId: getState().auth.userId, sessionType };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to create session');
  }
});
```

- [ ] **Step 4: Store sessionType in the create fulfilled handler**

In the `extraReducers` builder, update the `createTinderSession.fulfilled` case:

```js
builder.addCase(createTinderSession.fulfilled, (state, action) => {
  state.loading = false;
  state.session = action.payload.session;
  state.sessionType = action.payload.sessionType;
  state.phase = 'lobby';
  state.currentIndex = 0;
});
```

- [ ] **Step 5: Clear sessionType on reset**

`resetTinder` uses `Object.assign(state, initialState)` which already includes `sessionType: 'activity'` — no change needed.

Also update `cancelTinderSession.fulfilled` case — it also uses `Object.assign(state, initialState)`, so no change needed there either.

- [ ] **Step 6: Update fetchActiveSession to restore sessionType**

In the `fetchActiveSession.fulfilled` case, add sessionType restoration:

```js
builder.addCase(fetchActiveSession.fulfilled, (state, action) => {
  if (action.payload) {
    const { session, userId } = action.payload;
    state.session = session;
    state.sessionType = session.session_type || 'activity';
    state.phase = computePhase(session, userId);
  }
});
```

- [ ] **Step 7: Commit**

```bash
cd /home/jimby/tandem
git add frontend/src/services/watchApi.js frontend/src/store/slices/tinderSlice.js
git commit -m "feat: add sessionType to tinder slice and watchApi service"
```

---

## Task 7: Navigation Rename

**Files:**
- Modify: `frontend/src/components/Common/Navigation.jsx`

- [ ] **Step 1: Rename "Right Now" to "Decide" in the nav tabs array**

In `frontend/src/components/Common/Navigation.jsx`, find the tab with `label: 'Right Now'` and change it to `label: 'Decide'`. No other changes needed.

```js
    {
      to: '/tinder',
      label: 'Decide',   // was: 'Right Now'
      icon: (
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>
      ),
    },
```

- [ ] **Step 2: Commit**

```bash
cd /home/jimby/tandem
git add frontend/src/components/Common/Navigation.jsx
git commit -m "feat: rename Right Now tab to Decide"
```

---

## Task 8: SessionLobby — Mode Picker + Watch Filters

**Files:**
- Modify: `frontend/src/components/TinderMode/SessionLobby.jsx`

- [ ] **Step 1: Replace SessionLobby.jsx entirely**

```jsx
// frontend/src/components/TinderMode/SessionLobby.jsx
import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createTinderSession, joinTinderSession, fetchActiveSession, cancelTinderSession } from '../../store/slices/tinderSlice';
import { useTags } from '../../hooks/useTags';
import { filterActivitiesForRightNow } from '../../utils/activityFilters';
import { getWatchLibrary } from '../../services/watchApi';

const EFFORT_LEVELS = ['Low', 'Medium', 'High'];
const LOCATIONS = ['Home', 'Out'];

export default function SessionLobby() {
  const dispatch = useDispatch();
  const { session, loading } = useSelector((state) => state.tinder);
  const userId = useSelector((state) => state.auth.userId);
  const activities = useSelector((state) => state.activities.items);

  const [mode, setMode] = useState('activity'); // 'activity' | 'watch'
  const [activityFilters, setActivityFilters] = useState({ effort_level: '', location_type: '', tags: [] });
  const [watchFilters, setWatchFilters] = useState({ type: '', genres: [], max_duration: '' });
  const [library, setLibrary] = useState({ types: [], genres: [] });
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [libraryError, setLibraryError] = useState(null);

  const availableTags = useTags();
  const matchingCount = filterActivitiesForRightNow(activities, activityFilters).length;
  const isMySession = session && String(session.created_by_user_id) === String(userId);

  useEffect(() => {
    dispatch(fetchActiveSession());
  }, [dispatch]);

  useEffect(() => {
    if (mode === 'watch' && library.genres.length === 0) {
      setLibraryLoading(true);
      setLibraryError(null);
      getWatchLibrary()
        .then((res) => setLibrary(res.data))
        .catch(() => setLibraryError('Could not reach Plex — is it running?'))
        .finally(() => setLibraryLoading(false));
    }
  }, [mode]);

  const toggleActivityTag = (tag) => {
    setActivityFilters((f) => ({
      ...f,
      tags: f.tags.includes(tag) ? f.tags.filter((t) => t !== tag) : [...f.tags, tag],
    }));
  };

  const toggleWatchGenre = (genre) => {
    setWatchFilters((f) => ({
      ...f,
      genres: f.genres.includes(genre) ? f.genres.filter((g) => g !== genre) : [...f.genres, genre],
    }));
  };

  const handleCreate = () => {
    if (mode === 'watch') {
      const cleanFilters = {};
      if (watchFilters.type) cleanFilters.type = watchFilters.type;
      if (watchFilters.genres.length > 0) cleanFilters.genres = watchFilters.genres;
      if (watchFilters.max_duration) cleanFilters.max_duration = Number(watchFilters.max_duration);
      dispatch(createTinderSession({ filters: cleanFilters, sessionType: 'watch' }));
    } else {
      const cleanFilters = {};
      if (activityFilters.effort_level) cleanFilters.effort_level = activityFilters.effort_level;
      if (activityFilters.location_type) cleanFilters.location_type = activityFilters.location_type;
      if (activityFilters.tags.length > 0) cleanFilters.tags = activityFilters.tags;
      dispatch(createTinderSession({ filters: cleanFilters, sessionType: 'activity' }));
    }
  };

  const handleJoin = () => {
    if (session?.id) dispatch(joinTinderSession(session.id));
  };

  // Current user created the session — show waiting screen
  if (session?.status === 'Waiting' && isMySession) {
    return (
      <div className="flex flex-col items-center gap-6 py-8">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/75 p-6 text-center shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/15">
            <svg className="h-8 w-8 text-emerald-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-white">Waiting for Partner</h3>
          <p className="mt-2 text-sm text-slate-300/80">
            Session ready with {session.activities?.length || 0}{' '}
            {session.session_type === 'watch' ? 'titles' : 'activities'}. Share the app with your partner to join.
          </p>
          <button onClick={() => dispatch(cancelTinderSession(session.id))} className="btn-secondary mt-5 w-full">
            Cancel Session
          </button>
        </div>
      </div>
    );
  }

  // Partner created the session — show join option
  if (session?.status === 'Waiting' && !isMySession) {
    const isWatch = session.session_type === 'watch';
    return (
      <div className="flex flex-col items-center gap-6 py-8">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-900/75 p-6 text-center shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-500/15">
            <svg className="h-8 w-8 text-emerald-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-white">Session Waiting</h3>
          <p className="mt-2 text-sm text-slate-300/80">
            Your partner started a {isWatch ? 'Watch' : 'Activity'} session. Ready to join?
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {session.activities?.length || '?'} {isWatch ? 'titles' : 'activities'} loaded
          </p>
          <button onClick={handleJoin} disabled={loading} className="btn-primary mt-5 w-full">
            {loading ? 'Joining...' : 'Join Session'}
          </button>
        </div>
      </div>
    );
  }

  // No session — show create option
  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="w-full max-w-sm space-y-5 rounded-3xl border border-white/10 bg-slate-900/75 p-6 shadow-[0_24px_70px_-40px_rgba(56,189,248,0.8)]">
        <h3 className="text-center text-lg font-semibold text-white">Start a Session</h3>

        {/* Mode picker */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode('activity')}
            className={`flex-1 rounded-xl border py-2 text-sm font-medium transition ${
              mode === 'activity'
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
            }`}
          >
            Activity
          </button>
          <button
            type="button"
            onClick={() => setMode('watch')}
            className={`flex-1 rounded-xl border py-2 text-sm font-medium transition ${
              mode === 'watch'
                ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
            }`}
          >
            Watch
          </button>
        </div>

        {mode === 'activity' ? (
          <>
            <p className="text-center text-sm text-slate-300/80">Pick filters, then swipe together.</p>
            <div className="rounded-xl border-2 border-emerald-300 bg-emerald-500/20 p-3 text-center">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-100">Issue Count</p>
              <p className="text-2xl font-black leading-6 text-emerald-50">{matchingCount}</p>
              <p className="mt-1 text-xs text-emerald-100/90">matching Right Now results</p>
            </div>

            {/* Effort filter */}
            <div>
              <label className="field-label">Effort Level</label>
              <div className="flex gap-2">
                {EFFORT_LEVELS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setActivityFilters((f) => ({ ...f, effort_level: f.effort_level === level ? '' : level }))}
                    className={`flex-1 rounded-xl border py-2 text-sm font-medium transition ${
                      activityFilters.effort_level === level
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            {/* Location filter */}
            <div>
              <label className="field-label">Location</label>
              <div className="flex gap-2">
                {LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setActivityFilters((f) => ({ ...f, location_type: f.location_type === loc ? '' : loc }))}
                    className={`flex-1 rounded-xl border py-2 text-sm font-medium transition ${
                      activityFilters.location_type === loc
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>

            {/* Tags filter */}
            <div>
              <label className="field-label">Tags (any match)</label>
              <div className="flex flex-wrap gap-2">
                {availableTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleActivityTag(tag)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      activityFilters.tags.includes(tag)
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            <p className="text-center text-sm text-slate-300/80">Pick from your Plex library together.</p>

            {libraryError && (
              <div className="rounded-xl border border-red-400/30 bg-red-500/15 p-3 text-center text-sm text-red-300">
                {libraryError}
              </div>
            )}

            {libraryLoading ? (
              <p className="text-center text-sm text-slate-500">Loading Plex library...</p>
            ) : (
              <>
                {/* Type filter */}
                {library.types.length > 0 && (
                  <div>
                    <label className="field-label">Type</label>
                    <div className="flex gap-2">
                      {['movie', 'show'].filter((t) => library.types.includes(t)).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setWatchFilters((f) => ({ ...f, type: f.type === t ? '' : t }))}
                          className={`flex-1 rounded-xl border py-2 text-sm font-medium capitalize transition ${
                            watchFilters.type === t
                              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                              : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                          }`}
                        >
                          {t === 'movie' ? 'Movies' : 'Shows'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Genre filter */}
                {library.genres.length > 0 && (
                  <div>
                    <label className="field-label">Genres (any match)</label>
                    <div className="flex flex-wrap gap-2">
                      {library.genres.map((genre) => (
                        <button
                          key={genre}
                          type="button"
                          onClick={() => toggleWatchGenre(genre)}
                          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                            watchFilters.genres.includes(genre)
                              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                              : 'border-white/10 bg-slate-800/70 text-slate-400 hover:bg-slate-700/80'
                          }`}
                        >
                          {genre}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Max duration filter (movies only makes sense) */}
                <div>
                  <label className="field-label">Max Duration (minutes, optional)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 120"
                    value={watchFilters.max_duration}
                    onChange={(e) => setWatchFilters((f) => ({ ...f, max_duration: e.target.value }))}
                    className="w-full rounded-xl border border-white/10 bg-slate-800/70 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-400/60 focus:outline-none"
                  />
                </div>
              </>
            )}
          </>
        )}

        <button onClick={handleCreate} disabled={loading || (mode === 'watch' && !!libraryError)} className="btn-primary w-full">
          {loading ? 'Creating...' : 'Start Swiping'}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify in browser**

Open `http://localhost:3000/tinder`. Confirm:
- Mode picker shows "Activity" | "Watch" buttons
- Activity mode shows existing filters (unchanged)
- Watch mode shows loading state then Plex genres/types
- Creating an activity session still works

- [ ] **Step 3: Commit**

```bash
cd /home/jimby/tandem
git add frontend/src/components/TinderMode/SessionLobby.jsx
git commit -m "feat: add mode picker and watch filters to SessionLobby"
```

---

## Task 9: SwipeCard Media Variant

**Files:**
- Modify: `frontend/src/components/TinderMode/SwipeCard.jsx`

- [ ] **Step 1: Add media card variant to SwipeCard.jsx**

Replace `SwipeCard.jsx` entirely:

```jsx
// frontend/src/components/TinderMode/SwipeCard.jsx
const effortColors = {
  Low: 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  Medium: 'border border-amber-400/40 bg-amber-500/15 text-amber-200',
  High: 'border border-red-400/40 bg-red-500/15 text-red-200',
};

function formatDuration(durationMinutes) {
  if (!durationMinutes) return null;
  const hours = Number(durationMinutes) / 60;
  if (!Number.isFinite(hours)) return null;
  return `${Number(hours.toFixed(2))}h`;
}

function VoteButtons({ onVote, disabled }) {
  return (
    <div className="flex justify-center gap-6 pt-2">
      <button
        onClick={() => onVote('no')}
        disabled={disabled}
        className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-red-400/35 bg-red-500/15 text-red-300 transition-all hover:bg-red-500/25 active:scale-95 disabled:opacity-50"
      >
        <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
      <button
        onClick={() => onVote('yes')}
        disabled={disabled}
        className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-400/35 bg-emerald-500/15 text-emerald-300 transition-all hover:bg-emerald-500/25 active:scale-95 disabled:opacity-50"
      >
        <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
        </svg>
      </button>
    </div>
  );
}

function MediaCard({ item, onVote, disabled }) {
  const genres = Array.isArray(item.genres) ? item.genres : [];
  return (
    <div className="w-full max-w-sm">
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-slate-900/80 shadow-[0_30px_80px_-40px_rgba(56,189,248,0.85)]">
        {item.poster_url && (
          <div className="relative h-64 w-full overflow-hidden bg-slate-800">
            <img
              src={item.poster_url}
              alt={item.title}
              className="h-full w-full object-cover"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
              <h2 className="text-xl font-bold text-white leading-tight drop-shadow">{item.title}</h2>
              <span className="shrink-0 rounded-full border border-sky-400/40 bg-sky-500/20 px-2.5 py-0.5 text-xs font-medium capitalize text-sky-200">
                {item.type === 'show' ? 'Show' : 'Movie'}
              </span>
            </div>
          </div>
        )}
        <div className="p-5 space-y-3">
          {!item.poster_url && (
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-bold text-white">{item.title}</h2>
              <span className="shrink-0 rounded-full border border-sky-400/40 bg-sky-500/20 px-2.5 py-0.5 text-xs font-medium capitalize text-sky-200">
                {item.type === 'show' ? 'Show' : 'Movie'}
              </span>
            </div>
          )}

          <div className="flex flex-wrap gap-2 text-xs text-slate-400">
            {item.year && <span className="chip">{item.year}</span>}
            {item.duration_minutes && <span className="chip">{formatDuration(item.duration_minutes)}</span>}
          </div>

          {item.description && (
            <p className="line-clamp-3 text-sm text-slate-300/85">{item.description}</p>
          )}

          {genres.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {genres.map((g) => (
                <span key={g} className="rounded-full border border-sky-400/40 bg-sky-500/10 px-2.5 py-0.5 text-xs text-sky-200">
                  {g}
                </span>
              ))}
            </div>
          )}

          <VoteButtons onVote={onVote} disabled={disabled} />
        </div>
      </div>
    </div>
  );
}

export default function SwipeCard({ activity, sessionType, onVote, disabled }) {
  if (sessionType === 'watch') {
    return <MediaCard item={activity} onVote={onVote} disabled={disabled} />;
  }

  return (
    <div className="w-full max-w-sm">
      <div className="rounded-3xl border border-white/10 bg-slate-900/80 p-6 shadow-[0_30px_80px_-40px_rgba(56,189,248,0.85)]">
        <div className="flex items-start justify-between gap-3 mb-4">
          <h2 className="text-xl font-bold text-white">{activity.title}</h2>
          {activity.effort_level && (
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${effortColors[activity.effort_level] || 'bg-slate-800 text-slate-400'}`}>
              {activity.effort_level}
            </span>
          )}
        </div>

        {activity.description && (
          <p className="mb-4 line-clamp-3 text-sm text-slate-300/85">{activity.description}</p>
        )}

        <div className="mb-4 flex flex-wrap gap-2 text-xs text-slate-400">
          {activity.location_type && <span className="chip">{activity.location_type}</span>}
          {activity.duration_minutes && <span className="chip">{formatDuration(activity.duration_minutes)}</span>}
        </div>

        {activity.tags && activity.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-6">
            {(Array.isArray(activity.tags) ? activity.tags : []).map((tag) => (
              <span key={tag} className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-200">
                {tag}
              </span>
            ))}
          </div>
        )}

        <VoteButtons onVote={onVote} disabled={disabled} />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
cd /home/jimby/tandem
git add frontend/src/components/TinderMode/SwipeCard.jsx
git commit -m "feat: add media card variant to SwipeCard for watch sessions"
```

---

## Task 10: TinderPage — Pass sessionType

**Files:**
- Modify: `frontend/src/pages/TinderPage.jsx`

- [ ] **Step 1: Read sessionType from Redux and pass to SwipeCard**

In `TinderPage.jsx`, update the `useSelector` line to also read `sessionType`:

```js
const { session, phase, currentIndex, sessionType } = useSelector((state) => state.tinder);
```

Then update the `SwipeCard` render call to include the `sessionType` prop:

```jsx
<SwipeCard activity={currentActivity} sessionType={sessionType} onVote={handleVote} />
```

- [ ] **Step 2: Verify end-to-end in browser**

1. Open `http://localhost:3000/tinder`
2. Select "Watch" mode
3. Choose some genres / type filters
4. Click "Start Swiping"
5. Confirm media cards appear with posters, genres, year
6. Swipe yes/no through cards
7. On the second device (or same browser, second tab logged in as partner), join the session
8. Confirm both can swipe and the finalist/tournament flow works

- [ ] **Step 3: Commit**

```bash
cd /home/jimby/tandem
git add frontend/src/pages/TinderPage.jsx
git commit -m "feat: pass sessionType to SwipeCard in TinderPage"
```

---

## Done

All 10 tasks complete. The Decide tab now supports both Activity and Watch modes. Watch sessions pull from your Plex library, render poster-forward media cards, and run through the same swipe → finalists → tournament → winner flow.

**Next steps if desired:**
- Add PLEX_URL and PLEX_TOKEN to your `.env` file if not already done
- Run `./tandem.sh restart` to pick up env changes
