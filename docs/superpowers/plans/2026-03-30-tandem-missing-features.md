# Tandem Missing Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build all missing features from the Tandem v1 spec: Tinder "Right Now" mode, calendar integration, notification settings, scores Redux slice, missing frontend components, and backend tests.

**Architecture:** Extends the existing Express/PostgreSQL/Socket.io backend and React/Redux/Tailwind frontend. Tinder mode uses real-time Socket.io sessions with swipe voting. Calendar integration uses Google Calendar API. Tests use jest+supertest (backend) and vitest (frontend).

**Tech Stack:**
- Backend: Node.js, Express, PostgreSQL, Socket.io, jsonwebtoken, googleapis
- Frontend: React, Redux Toolkit, Tailwind CSS, Socket.io-client, vitest
- Testing: jest + supertest (backend), vitest (frontend)

---

## File Structure

### New Backend Files
```
backend/src/
├── services/tinderService.js       (Tinder session business logic)
├── controllers/tinderController.js  (Tinder HTTP handlers)
├── routes/tinder.js                 (Tinder routes)
├── services/calendarService.js      (Google Calendar integration)
├── middleware/validation.js         (Request validation helpers)
backend/tests/
├── scores.test.js                   (Scoring service tests)
├── activities.test.js               (Activity service tests)
├── schedule.test.js                 (Schedule service tests)
├── tinder.test.js                   (Tinder service tests)
├── setup.js                         (Shared test setup/teardown)
```

### New Frontend Files
```
frontend/src/
├── store/slices/scoresSlice.js      (Scores Redux state)
├── store/slices/tinderSlice.js      (Tinder session Redux state)
├── components/TinderMode/
│   ├── SwipeCard.jsx                (Activity card for swiping)
│   ├── SessionLobby.jsx            (Create/join session UI)
│   └── FinalPick.jsx               (Final voting results)
├── components/Settings/
│   └── NotificationSettings.jsx     (Notification preferences)
```

### Modified Files
```
backend/src/app.js                   (Register tinder routes)
backend/src/config/env.js            (Google Calendar config)
backend/package.json                 (Add googleapis, jest config)
frontend/src/store/store.js          (Add scores + tinder reducers)
frontend/src/hooks/useSocket.js      (Add tinder Socket.io events)
frontend/src/pages/TinderPage.jsx    (Replace placeholder with real UI)
frontend/src/pages/SettingsPage.jsx  (Add notification settings section)
frontend/src/pages/WeViewPage.jsx    (Use scores slice for ready-to-score)
frontend/src/pages/HistoryPage.jsx   (Fix effort_level field name)
```

---

## Phase 1: Backend Tinder Service

### Task 1: Create Tinder Service

**Files:**
- Create: `backend/src/services/tinderService.js`

- [ ] **Step 1: Create tinderService.js with createSession**

```javascript
// backend/src/services/tinderService.js
import pool from '../config/database.js';

/**
 * Create a new Tinder session with filters.
 * Populates session_activities with up to 20 matching activities.
 * @param {number} userId
 * @param {{ tags?: string[], effort_level?: string, location_type?: string, max_distance?: number }} filters
 * @returns {Promise<object>} session with activities array
 */
export async function createSession(userId, filters = {}) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sessionResult = await client.query(
      `INSERT INTO tinder_sessions (created_by_user_id, status, filters)
       VALUES ($1, 'Waiting', $2)
       RETURNING *`,
      [userId, JSON.stringify(filters)]
    );
    const session = sessionResult.rows[0];

    // Build query for matching activities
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

    let tagJoin = '';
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
              a.distance_miles, a.duration_minutes, a.tags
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

    // Insert activities into session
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

/**
 * Join an existing Tinder session (sets status to Active).
 * @param {number} sessionId
 * @param {number} userId
 * @returns {Promise<object>} session with activities
 */
export async function joinSession(sessionId, userId) {
  const sessionResult = await pool.query(
    'SELECT * FROM tinder_sessions WHERE id = $1',
    [sessionId]
  );
  if (sessionResult.rows.length === 0) {
    const err = new Error('Session not found');
    err.statusCode = 404;
    throw err;
  }

  const session = sessionResult.rows[0];
  if (session.status !== 'Waiting') {
    const err = new Error('Session is no longer available to join');
    err.statusCode = 400;
    throw err;
  }

  await pool.query(
    `UPDATE tinder_sessions SET status = 'Active', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
    [sessionId]
  );
  session.status = 'Active';

  // Fetch session activities with details
  const activitiesResult = await pool.query(
    `SELECT a.id, a.title, a.description, a.effort_level, a.location_type,
            a.distance_miles, a.duration_minutes,
            tsa.id AS tsa_id, tsa.round, tsa.user1_vote, tsa.user2_vote
     FROM tinder_session_activities tsa
     JOIN activities a ON a.id = tsa.activity_id
     WHERE tsa.session_id = $1
     ORDER BY tsa.id`,
    [sessionId]
  );

  session.activities = activitiesResult.rows;
  return session;
}

/**
 * Record a vote for an activity in a session.
 * user1 = session creator, user2 = joiner. OR logic: either "yes" advances it.
 * @param {number} sessionId
 * @param {number} activityId
 * @param {number} userId
 * @param {'yes'|'no'} vote
 * @returns {Promise<{ vote: object, advanced: boolean }>}
 */
export async function castVote(sessionId, activityId, userId, vote) {
  const sessionResult = await pool.query(
    'SELECT * FROM tinder_sessions WHERE id = $1',
    [sessionId]
  );
  if (sessionResult.rows.length === 0) {
    const err = new Error('Session not found');
    err.statusCode = 404;
    throw err;
  }

  const session = sessionResult.rows[0];
  const isCreator = session.created_by_user_id === userId;
  const voteColumn = isCreator ? 'user1_vote' : 'user2_vote';

  const updateResult = await pool.query(
    `UPDATE tinder_session_activities
     SET ${voteColumn} = $1
     WHERE session_id = $2 AND activity_id = $3
     RETURNING *`,
    [vote, sessionId, activityId]
  );

  if (updateResult.rows.length === 0) {
    const err = new Error('Activity not in this session');
    err.statusCode = 404;
    throw err;
  }

  const row = updateResult.rows[0];
  // OR logic: if either person voted yes, it advances
  const advanced = row.user1_vote === 'yes' || row.user2_vote === 'yes';

  return { vote: row, advanced };
}

/**
 * Get the current state of a session including all activity votes.
 * @param {number} sessionId
 * @returns {Promise<object>}
 */
export async function getSession(sessionId) {
  const sessionResult = await pool.query(
    'SELECT * FROM tinder_sessions WHERE id = $1',
    [sessionId]
  );
  if (sessionResult.rows.length === 0) {
    const err = new Error('Session not found');
    err.statusCode = 404;
    throw err;
  }

  const session = sessionResult.rows[0];

  const activitiesResult = await pool.query(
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

  session.activities = activitiesResult.rows;
  return session;
}

/**
 * Submit a final score for an activity in a session (used during finalist voting).
 * @param {number} sessionId
 * @param {number} activityId
 * @param {number} score 1-100
 * @returns {Promise<object>}
 */
export async function submitFinalScore(sessionId, activityId, score) {
  const result = await pool.query(
    `UPDATE tinder_session_activities
     SET final_score = COALESCE(final_score, 0) + $1
     WHERE session_id = $2 AND activity_id = $3
     RETURNING *`,
    [score, sessionId, activityId]
  );
  if (result.rows.length === 0) {
    const err = new Error('Activity not in session');
    err.statusCode = 404;
    throw err;
  }
  return result.rows[0];
}

/**
 * Complete a session — picks the winner (highest final_score among advanced activities).
 * @param {number} sessionId
 * @returns {Promise<object>} session with winner
 */
export async function completeSession(sessionId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `UPDATE tinder_sessions SET status = 'Complete', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [sessionId]
    );

    // Get the winner (highest final_score among activities where either voted yes)
    const winnerResult = await client.query(
      `SELECT tsa.*, a.title
       FROM tinder_session_activities tsa
       JOIN activities a ON a.id = tsa.activity_id
       WHERE tsa.session_id = $1
         AND (tsa.user1_vote = 'yes' OR tsa.user2_vote = 'yes')
       ORDER BY tsa.final_score DESC NULLS LAST
       LIMIT 1`,
      [sessionId]
    );

    await client.query('COMMIT');

    const session = await getSession(sessionId);
    session.winner = winnerResult.rows[0] || null;
    return session;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Get the most recent active/waiting session (for auto-joining).
 * @returns {Promise<object|null>}
 */
export async function getActiveSession() {
  const result = await pool.query(
    `SELECT * FROM tinder_sessions
     WHERE status IN ('Waiting', 'Active')
     ORDER BY created_at DESC
     LIMIT 1`
  );
  return result.rows[0] || null;
}
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/services/tinderService.js
git commit -m "feat: add tinder session service with create, join, vote, complete"
```

---

### Task 2: Create Tinder Controller and Routes

**Files:**
- Create: `backend/src/controllers/tinderController.js`
- Create: `backend/src/routes/tinder.js`
- Modify: `backend/src/app.js`

- [ ] **Step 1: Create tinderController.js**

```javascript
// backend/src/controllers/tinderController.js
import { broadcastToAll } from '../config/socketio.js';
import {
  createSession,
  joinSession,
  castVote,
  getSession,
  submitFinalScore,
  completeSession,
  getActiveSession,
} from '../services/tinderService.js';

export async function create(req, res, next) {
  try {
    const session = await createSession(req.user.id, req.body.filters || {});
    const io = req.app.get('io');
    broadcastToAll(io, 'tinderSessionCreated', session);
    return res.status(201).json(session);
  } catch (err) {
    next(err);
  }
}

export async function join(req, res, next) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const session = await joinSession(sessionId, req.user.id);
    const io = req.app.get('io');
    broadcastToAll(io, 'tinderSessionJoined', session);
    return res.json(session);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function vote(req, res, next) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const { activityId, vote: userVote } = req.body;
    const result = await castVote(sessionId, activityId, req.user.id, userVote);
    const io = req.app.get('io');
    broadcastToAll(io, 'tinderVoteCast', { sessionId, ...result });
    return res.json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function get(req, res, next) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const session = await getSession(sessionId);
    return res.json(session);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function scoreFinal(req, res, next) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const { activityId, score } = req.body;
    const result = await submitFinalScore(sessionId, activityId, score);
    const io = req.app.get('io');
    broadcastToAll(io, 'tinderFinalScore', { sessionId, result });
    return res.json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function complete(req, res, next) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const session = await completeSession(sessionId);
    const io = req.app.get('io');
    broadcastToAll(io, 'tinderSessionComplete', session);
    return res.json(session);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function active(req, res, next) {
  try {
    const session = await getActiveSession();
    if (!session) return res.status(404).json({ error: 'No active session' });
    return res.json(session);
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 2: Create tinder routes**

```javascript
// backend/src/routes/tinder.js
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { create, join, vote, get, scoreFinal, complete, active } from '../controllers/tinderController.js';

const router = Router();
router.use(authenticateToken);

router.post('/', create);                        // Create session
router.get('/active', active);                    // Get active/waiting session
router.get('/:sessionId', get);                   // Get session state
router.patch('/:sessionId/join', join);           // Join session
router.post('/:sessionId/vote', vote);            // Cast vote
router.post('/:sessionId/score', scoreFinal);     // Final score
router.post('/:sessionId/complete', complete);    // Complete session

export default router;
```

- [ ] **Step 3: Register tinder routes in app.js**

Add the import and route registration in `backend/src/app.js`:

After the existing import `import suggestionsRouter from './routes/suggestions.js';` add:
```javascript
import tinderRouter from './routes/tinder.js';
```

After `app.use('/suggestions', suggestionsRouter);` add:
```javascript
app.use('/tinder', tinderRouter);
```

- [ ] **Step 4: Commit**

```bash
git add backend/src/controllers/tinderController.js backend/src/routes/tinder.js backend/src/app.js
git commit -m "feat: add tinder session API routes (create, join, vote, score, complete)"
```

---

## Phase 2: Frontend Tinder Mode

### Task 3: Create Tinder Redux Slice

**Files:**
- Create: `frontend/src/store/slices/tinderSlice.js`
- Modify: `frontend/src/store/store.js`

- [ ] **Step 1: Create tinderSlice.js**

```javascript
// frontend/src/store/slices/tinderSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const createTinderSession = createAsyncThunk('tinder/create', async (filters, { rejectWithValue }) => {
  try {
    const res = await api.post('/tinder', { filters });
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to create session');
  }
});

export const fetchActiveSession = createAsyncThunk('tinder/fetchActive', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/tinder/active');
    return res.data;
  } catch (err) {
    if (err.response?.status === 404) return null;
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch session');
  }
});

export const joinTinderSession = createAsyncThunk('tinder/join', async (sessionId, { rejectWithValue }) => {
  try {
    const res = await api.patch(`/tinder/${sessionId}/join`);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to join session');
  }
});

export const fetchTinderSession = createAsyncThunk('tinder/fetch', async (sessionId, { rejectWithValue }) => {
  try {
    const res = await api.get(`/tinder/${sessionId}`);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch session');
  }
});

export const castTinderVote = createAsyncThunk('tinder/vote', async ({ sessionId, activityId, vote }, { rejectWithValue }) => {
  try {
    const res = await api.post(`/tinder/${sessionId}/vote`, { activityId, vote });
    return { activityId, ...res.data };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to vote');
  }
});

export const completeTinderSession = createAsyncThunk('tinder/complete', async (sessionId, { rejectWithValue }) => {
  try {
    const res = await api.post(`/tinder/${sessionId}/complete`);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to complete session');
  }
});

const initialState = {
  session: null,
  currentIndex: 0,
  phase: 'idle', // idle | lobby | swiping | results
  loading: false,
  error: null,
};

const tinderSlice = createSlice({
  name: 'tinder',
  initialState,
  reducers: {
    resetTinder(state) {
      Object.assign(state, initialState);
    },
    setPhase(state, action) {
      state.phase = action.payload;
    },
    nextCard(state) {
      state.currentIndex += 1;
    },
    socketSessionCreated(state, action) {
      state.session = action.payload;
      state.phase = 'lobby';
    },
    socketSessionJoined(state, action) {
      state.session = action.payload;
      state.phase = 'swiping';
      state.currentIndex = 0;
    },
    socketVoteCast(state, action) {
      if (!state.session) return;
      const { vote } = action.payload;
      const idx = state.session.activities.findIndex((a) => a.id === vote.activity_id);
      if (idx !== -1) {
        state.session.activities[idx] = { ...state.session.activities[idx], ...vote };
      }
    },
    socketSessionComplete(state, action) {
      state.session = action.payload;
      state.phase = 'results';
    },
  },
  extraReducers: (builder) => {
    builder.addCase(createTinderSession.pending, (state) => { state.loading = true; state.error = null; });
    builder.addCase(createTinderSession.fulfilled, (state, action) => {
      state.loading = false;
      state.session = action.payload;
      state.phase = 'lobby';
      state.currentIndex = 0;
    });
    builder.addCase(createTinderSession.rejected, (state, action) => { state.loading = false; state.error = action.payload; });

    builder.addCase(fetchActiveSession.fulfilled, (state, action) => {
      if (action.payload) {
        state.session = action.payload;
        state.phase = action.payload.status === 'Waiting' ? 'lobby' : 'swiping';
      }
    });

    builder.addCase(joinTinderSession.fulfilled, (state, action) => {
      state.session = action.payload;
      state.phase = 'swiping';
      state.currentIndex = 0;
    });

    builder.addCase(fetchTinderSession.fulfilled, (state, action) => {
      state.session = action.payload;
    });

    builder.addCase(castTinderVote.fulfilled, (state, action) => {
      if (!state.session) return;
      const { vote } = action.payload;
      const idx = state.session.activities.findIndex((a) => a.id === vote.activity_id);
      if (idx !== -1) {
        state.session.activities[idx] = { ...state.session.activities[idx], ...vote };
      }
    });

    builder.addCase(completeTinderSession.fulfilled, (state, action) => {
      state.session = action.payload;
      state.phase = 'results';
    });
  },
});

export const {
  resetTinder,
  setPhase,
  nextCard,
  socketSessionCreated,
  socketSessionJoined,
  socketVoteCast,
  socketSessionComplete,
} = tinderSlice.actions;
export default tinderSlice.reducer;
```

- [ ] **Step 2: Add tinder reducer to store.js**

In `frontend/src/store/store.js`, add the import and reducer:

```javascript
import tinderReducer from './slices/tinderSlice';
```

Add to the reducer object:
```javascript
tinder: tinderReducer,
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/store/slices/tinderSlice.js frontend/src/store/store.js
git commit -m "feat: add tinder Redux slice with session management"
```

---

### Task 4: Create Tinder Frontend Components

**Files:**
- Create: `frontend/src/components/TinderMode/SessionLobby.jsx`
- Create: `frontend/src/components/TinderMode/SwipeCard.jsx`
- Create: `frontend/src/components/TinderMode/FinalPick.jsx`

- [ ] **Step 1: Create SessionLobby.jsx**

```jsx
// frontend/src/components/TinderMode/SessionLobby.jsx
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { createTinderSession, joinTinderSession, fetchActiveSession } from '../../store/slices/tinderSlice';
import { useEffect } from 'react';

const EFFORT_LEVELS = ['Low', 'Medium', 'High'];
const LOCATIONS = ['Home', 'Outdoor', 'Indoor'];

export default function SessionLobby() {
  const dispatch = useDispatch();
  const { session, loading } = useSelector((state) => state.tinder);
  const [filters, setFilters] = useState({ effort_level: '', location_type: '' });

  useEffect(() => {
    dispatch(fetchActiveSession());
  }, [dispatch]);

  const handleCreate = () => {
    const cleanFilters = {};
    if (filters.effort_level) cleanFilters.effort_level = filters.effort_level;
    if (filters.location_type) cleanFilters.location_type = filters.location_type;
    dispatch(createTinderSession(cleanFilters));
  };

  const handleJoin = () => {
    if (session?.id) dispatch(joinTinderSession(session.id));
  };

  // Someone else created a session — show join option
  if (session?.status === 'Waiting') {
    return (
      <div className="flex flex-col items-center gap-6 py-8">
        <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 text-center w-full max-w-sm">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-indigo-950 border border-indigo-800">
            <svg className="h-8 w-8 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-100">Session Waiting</h3>
          <p className="mt-2 text-sm text-gray-400">Your partner started a session. Ready to join?</p>
          <p className="mt-1 text-xs text-gray-500">
            {session.activities?.length || '?'} activities loaded
          </p>
          <button
            onClick={handleJoin}
            disabled={loading}
            className="mt-5 w-full rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {loading ? 'Joining...' : 'Join Session'}
          </button>
        </div>
      </div>
    );
  }

  // No session — show create option
  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 w-full max-w-sm space-y-5">
        <h3 className="text-lg font-semibold text-gray-100 text-center">Start a Session</h3>
        <p className="text-sm text-gray-400 text-center">Pick filters to narrow your activities, then swipe together.</p>

        {/* Effort filter */}
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300">Effort Level</label>
          <div className="flex gap-2">
            {EFFORT_LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setFilters((f) => ({ ...f, effort_level: f.effort_level === level ? '' : level }))}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                  filters.effort_level === level
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {/* Location filter */}
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300">Location</label>
          <div className="flex gap-2">
            {LOCATIONS.map((loc) => (
              <button
                key={loc}
                type="button"
                onClick={() => setFilters((f) => ({ ...f, location_type: f.location_type === loc ? '' : loc }))}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                  filters.location_type === loc
                    ? 'bg-violet-600 text-white'
                    : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                }`}
              >
                {loc}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleCreate}
          disabled={loading}
          className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          {loading ? 'Creating...' : 'Start Swiping'}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create SwipeCard.jsx**

```jsx
// frontend/src/components/TinderMode/SwipeCard.jsx
const effortColors = {
  Low: 'bg-green-900 text-green-300',
  Medium: 'bg-yellow-900 text-yellow-300',
  High: 'bg-red-900 text-red-300',
};

export default function SwipeCard({ activity, onVote, disabled }) {
  return (
    <div className="w-full max-w-sm">
      <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <h2 className="text-xl font-bold text-gray-100">{activity.title}</h2>
          {activity.effort_level && (
            <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${effortColors[activity.effort_level] || 'bg-gray-800 text-gray-400'}`}>
              {activity.effort_level}
            </span>
          )}
        </div>

        {/* Description */}
        {activity.description && (
          <p className="text-sm text-gray-400 mb-4 line-clamp-3">{activity.description}</p>
        )}

        {/* Meta */}
        <div className="flex flex-wrap gap-2 mb-4 text-xs text-gray-500">
          {activity.location_type && (
            <span className="rounded-full bg-gray-800 px-2.5 py-1">{activity.location_type}</span>
          )}
          {activity.duration_minutes && (
            <span className="rounded-full bg-gray-800 px-2.5 py-1">{activity.duration_minutes} min</span>
          )}
          {activity.distance_miles && (
            <span className="rounded-full bg-gray-800 px-2.5 py-1">{activity.distance_miles} mi</span>
          )}
        </div>

        {/* Tags */}
        {activity.tags && activity.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-6">
            {(Array.isArray(activity.tags) ? activity.tags : []).map((tag) => (
              <span key={tag} className="rounded-full bg-indigo-950 border border-indigo-800/50 px-2.5 py-0.5 text-xs text-indigo-300">
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Vote buttons */}
        <div className="flex justify-center gap-6 pt-2">
          <button
            onClick={() => onVote('no')}
            disabled={disabled}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-red-900/40 border-2 border-red-800/40 text-red-400 hover:bg-red-900/60 active:scale-95 transition-all disabled:opacity-50"
          >
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <button
            onClick={() => onVote('yes')}
            disabled={disabled}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-green-900/40 border-2 border-green-800/40 text-green-400 hover:bg-green-900/60 active:scale-95 transition-all disabled:opacity-50"
          >
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create FinalPick.jsx**

```jsx
// frontend/src/components/TinderMode/FinalPick.jsx
import { useDispatch } from 'react-redux';
import { completeTinderSession, resetTinder } from '../../store/slices/tinderSlice';

export default function FinalPick({ session }) {
  const dispatch = useDispatch();

  if (!session) return null;

  const advancedActivities = (session.activities || []).filter(
    (a) => a.user1_vote === 'yes' || a.user2_vote === 'yes'
  );

  const isComplete = session.status === 'Complete';
  const winner = session.winner;

  const handleComplete = () => {
    dispatch(completeTinderSession(session.id));
  };

  const handleNewSession = () => {
    dispatch(resetTinder());
  };

  if (isComplete && winner) {
    return (
      <div className="flex flex-col items-center gap-6 py-8">
        <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 text-center w-full max-w-sm">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-950 border border-green-800">
            <svg className="h-8 w-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h3 className="text-xl font-bold text-gray-100">{winner.title}</h3>
          <p className="mt-2 text-sm text-green-400">You both picked this one!</p>
          <button
            onClick={handleNewSession}
            className="mt-6 w-full rounded-xl border border-gray-700 py-3 text-sm font-medium text-gray-300 hover:bg-gray-800"
          >
            Start New Session
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 py-8">
      <div className="rounded-2xl bg-gray-900 border border-gray-800 p-6 w-full max-w-sm">
        <h3 className="text-lg font-semibold text-gray-100 text-center mb-1">Swiping Done!</h3>
        <p className="text-sm text-gray-400 text-center mb-4">
          {advancedActivities.length} activities made the cut
        </p>

        <div className="space-y-2 mb-5">
          {advancedActivities.map((activity) => (
            <div key={activity.id} className="flex items-center gap-3 rounded-xl bg-gray-800 p-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-900/50 text-green-400">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <span className="text-sm font-medium text-gray-200 truncate">{activity.title}</span>
            </div>
          ))}
        </div>

        {advancedActivities.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-sm text-gray-500">No activities were liked. Try again with different filters?</p>
            <button
              onClick={handleNewSession}
              className="mt-4 w-full rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500"
            >
              Start Over
            </button>
          </div>
        ) : (
          <button
            onClick={handleComplete}
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Pick the Winner
          </button>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/components/TinderMode/SessionLobby.jsx frontend/src/components/TinderMode/SwipeCard.jsx frontend/src/components/TinderMode/FinalPick.jsx
git commit -m "feat: add tinder mode UI components (lobby, swipe card, final pick)"
```

---

### Task 5: Wire Up TinderPage and Socket Events

**Files:**
- Modify: `frontend/src/pages/TinderPage.jsx`
- Modify: `frontend/src/hooks/useSocket.js`

- [ ] **Step 1: Replace TinderPage.jsx placeholder with real UI**

```jsx
// frontend/src/pages/TinderPage.jsx
import { useDispatch, useSelector } from 'react-redux';
import SessionLobby from '../components/TinderMode/SessionLobby';
import SwipeCard from '../components/TinderMode/SwipeCard';
import FinalPick from '../components/TinderMode/FinalPick';
import { castTinderVote, nextCard, resetTinder } from '../store/slices/tinderSlice';

export default function TinderPage() {
  const dispatch = useDispatch();
  const { session, phase, currentIndex } = useSelector((state) => state.tinder);

  const activities = session?.activities || [];
  const currentActivity = activities[currentIndex];
  const isDoneSwiping = currentIndex >= activities.length;

  const handleVote = (vote) => {
    if (!session || !currentActivity) return;
    dispatch(castTinderVote({ sessionId: session.id, activityId: currentActivity.id, vote }));
    dispatch(nextCard());
  };

  return (
    <div className="min-h-screen bg-gray-950 pb-24 flex flex-col">
      <div className="mx-auto w-full max-w-2xl px-4 pt-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-100">Right Now Mode</h1>
            <p className="mt-1 text-sm text-gray-400">Swipe to decide what to do</p>
          </div>
          {phase !== 'idle' && (
            <button
              onClick={() => dispatch(resetTinder())}
              className="rounded-lg border border-gray-700 px-3 py-1.5 text-xs text-gray-400 hover:bg-gray-800"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-4 pb-8">
        {(phase === 'idle' || phase === 'lobby') && <SessionLobby />}

        {phase === 'swiping' && !isDoneSwiping && currentActivity && (
          <div className="flex flex-col items-center gap-4">
            <div className="text-sm text-gray-500">
              {currentIndex + 1} / {activities.length}
            </div>
            <SwipeCard activity={currentActivity} onVote={handleVote} />
          </div>
        )}

        {phase === 'swiping' && isDoneSwiping && <FinalPick session={session} />}

        {phase === 'results' && <FinalPick session={session} />}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add tinder Socket.io events to useSocket.js**

In `frontend/src/hooks/useSocket.js`, add these imports at the top:

```javascript
import {
  socketSessionCreated,
  socketSessionJoined,
  socketVoteCast,
  socketSessionComplete,
} from '../store/slices/tinderSlice';
```

Then add these listeners inside the `useEffect`, after the remember events section:

```javascript
    // ── Tinder events ────────────────────────────────────────────────────────

    socket.on('tinderSessionCreated', (session) => {
      dispatch(socketSessionCreated(session));
    });

    socket.on('tinderSessionJoined', (session) => {
      dispatch(socketSessionJoined(session));
    });

    socket.on('tinderVoteCast', (data) => {
      dispatch(socketVoteCast(data));
    });

    socket.on('tinderSessionComplete', (session) => {
      dispatch(socketSessionComplete(session));
    });
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/TinderPage.jsx frontend/src/hooks/useSocket.js
git commit -m "feat: wire tinder page with swipe UI and real-time socket events"
```

---

## Phase 3: Scores Redux Slice and Scoring Flow Fix

### Task 6: Create Scores Slice and Fix WeViewPage Scoring

**Files:**
- Create: `frontend/src/store/slices/scoresSlice.js`
- Modify: `frontend/src/store/store.js`
- Modify: `frontend/src/pages/WeViewPage.jsx`

- [ ] **Step 1: Create scoresSlice.js**

```javascript
// frontend/src/store/slices/scoresSlice.js
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchReadyToScore = createAsyncThunk('scores/fetchReady', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/scores/ready');
    return res.data.activities;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch');
  }
});

export const submitScore = createAsyncThunk('scores/submit', async ({ activityId, score }, { rejectWithValue }) => {
  try {
    const res = await api.post(`/scores/activity/${activityId}`, { score });
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to submit score');
  }
});

export const fetchActivityScores = createAsyncThunk('scores/fetchForActivity', async (activityId, { rejectWithValue }) => {
  try {
    const res = await api.get(`/scores/activity/${activityId}`);
    return { activityId, ...res.data };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch scores');
  }
});

const initialState = {
  readyToScore: [],
  loading: false,
  error: null,
};

const scoresSlice = createSlice({
  name: 'scores',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(fetchReadyToScore.pending, (state) => { state.loading = true; });
    builder.addCase(fetchReadyToScore.fulfilled, (state, action) => {
      state.loading = false;
      state.readyToScore = action.payload;
    });
    builder.addCase(fetchReadyToScore.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload;
    });
    builder.addCase(submitScore.fulfilled, (state, action) => {
      // Remove from readyToScore after scoring
      state.readyToScore = state.readyToScore.filter((a) => a.id !== action.payload.activity.id);
    });
  },
});

export default scoresSlice.reducer;
```

- [ ] **Step 2: Add scores reducer to store.js**

In `frontend/src/store/store.js`, add:

```javascript
import scoresReducer from './slices/scoresSlice';
```

Add to the reducer object:
```javascript
scores: scoresReducer,
```

- [ ] **Step 3: Update WeViewPage.jsx to use scores slice**

Replace the scoring logic in `frontend/src/pages/WeViewPage.jsx`. The key changes:

1. Import the scores thunks:
```javascript
import { fetchReadyToScore, submitScore } from '../store/slices/scoresSlice';
```

2. Replace the local `readyToScore` filter and `handleScoreSubmit` with the slice:
```javascript
const readyToScore = useSelector((state) => state.scores.readyToScore);

useEffect(() => {
  dispatch(fetchReadyToScore());
}, [dispatch]);

const handleScoreSubmit = async (score) => {
  if (!scoringActivity) return;
  try {
    await dispatch(submitScore({ activityId: scoringActivity.id, score })).unwrap();
    dispatch(addNotification({ type: 'success', message: 'Score submitted!' }));
    dispatch(fetchActivities());
  } catch {
    dispatch(addNotification({ type: 'error', message: 'Failed to submit score' }));
  }
  setShowScoreModal(false);
  setScoringActivity(null);
};
```

Remove the old `readyToScore` filter line:
```javascript
// DELETE THIS LINE:
const readyToScore = items.filter(
  (a) => a.status === 'Done' && (a.score == null || a.score === undefined)
);
```

Remove the old `handleScoreSubmit` that uses `api.post('/activities/${scoringActivity.id}/score', ...)`.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/store/slices/scoresSlice.js frontend/src/store/store.js frontend/src/pages/WeViewPage.jsx
git commit -m "feat: add scores Redux slice, fix scoring flow to use /scores API"
```

---

## Phase 4: Notification Settings

### Task 7: Create NotificationSettings Component

**Files:**
- Create: `frontend/src/components/Settings/NotificationSettings.jsx`
- Modify: `frontend/src/pages/SettingsPage.jsx`

- [ ] **Step 1: Create NotificationSettings.jsx**

```jsx
// frontend/src/components/Settings/NotificationSettings.jsx
import { useState, useEffect } from 'react';

const PREFS_KEY = 'tandem_notification_prefs';

const defaultPrefs = {
  scoring: true,
  scheduling: true,
  reminders: true,
};

export default function NotificationSettings() {
  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem(PREFS_KEY);
      return saved ? JSON.parse(saved) : defaultPrefs;
    } catch {
      return defaultPrefs;
    }
  });

  useEffect(() => {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  }, [prefs]);

  const toggle = (key) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const items = [
    { key: 'scoring', label: 'Scoring Updates', desc: 'When activities are ready to score or scored' },
    { key: 'scheduling', label: 'Scheduling', desc: 'Proposals, confirmations, and cancellations' },
    { key: 'reminders', label: 'Reminders', desc: 'Before scheduled activities start' },
  ];

  return (
    <div className="rounded-xl bg-gray-900 p-4 space-y-3">
      <h3 className="text-sm font-semibold text-gray-200">Notifications</h3>
      <div className="space-y-3">
        {items.map(({ key, label, desc }) => (
          <div key={key} className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm text-gray-300">{label}</p>
              <p className="text-xs text-gray-500">{desc}</p>
            </div>
            <button
              type="button"
              onClick={() => toggle(key)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                prefs[key] ? 'bg-indigo-600' : 'bg-gray-700'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                  prefs[key] ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Add NotificationSettings to SettingsPage.jsx**

In `frontend/src/pages/SettingsPage.jsx`:

Add the import:
```javascript
import NotificationSettings from '../components/Settings/NotificationSettings';
```

Add the component in the JSX, after the `<SuggestionsForm />` component:
```jsx
{/* Notifications */}
<NotificationSettings />
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/components/Settings/NotificationSettings.jsx frontend/src/pages/SettingsPage.jsx
git commit -m "feat: add notification settings with toggle preferences"
```

---

## Phase 5: Fix Field Name Mismatches in HistoryPage

### Task 8: Fix HistoryPage effort_level Reference

**Files:**
- Modify: `frontend/src/pages/HistoryPage.jsx`

- [ ] **Step 1: Fix effort field reference**

The backend returns `effort_level` but HistoryPage references `activity.effort`. On line 73:

Change:
```jsx
{activity.effort && (
  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${effortColors[activity.effort] || 'bg-gray-800 text-gray-400'}`}>
    {activity.effort}
  </span>
)}
```

To:
```jsx
{activity.effort_level && (
  <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${effortColors[activity.effort_level] || 'bg-gray-800 text-gray-400'}`}>
    {activity.effort_level}
  </span>
)}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/pages/HistoryPage.jsx
git commit -m "fix: use effort_level field name in history page"
```

---

## Phase 6: Google Calendar Integration

### Task 9: Create Calendar Service

**Files:**
- Create: `backend/src/services/calendarService.js`
- Modify: `backend/src/config/env.js`

- [ ] **Step 1: Add googleapis dependency**

Run: `cd /home/jimby/tandem/backend && npm install googleapis`

- [ ] **Step 2: Add calendar config to env.js**

In `backend/src/config/env.js`, add to the exported config object:

```javascript
google: {
  clientId: process.env.GOOGLE_CALENDAR_CLIENT_ID || '',
  clientSecret: process.env.GOOGLE_CALENDAR_CLIENT_SECRET || '',
  redirectUrl: process.env.GOOGLE_CALENDAR_REDIRECT_URL || 'http://localhost:5000/auth/google/callback',
},
```

- [ ] **Step 3: Create calendarService.js**

```javascript
// backend/src/services/calendarService.js
import { google } from 'googleapis';
import { config } from '../config/env.js';

/**
 * Create an OAuth2 client for Google Calendar API.
 * Requires GOOGLE_CALENDAR_CLIENT_ID, GOOGLE_CALENDAR_CLIENT_SECRET,
 * and GOOGLE_CALENDAR_REDIRECT_URL in environment.
 */
function getOAuth2Client() {
  return new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.redirectUrl
  );
}

/**
 * Generate the Google OAuth consent URL.
 * @returns {string}
 */
export function getAuthUrl() {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/calendar'],
  });
}

/**
 * Exchange an authorization code for tokens.
 * @param {string} code
 * @returns {Promise<object>} tokens object
 */
export async function getTokensFromCode(code) {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
}

/**
 * Create a calendar event for a scheduled activity.
 * @param {object} tokens — { access_token, refresh_token }
 * @param {{ title: string, description?: string, startTime: string|Date, endTime?: string|Date, address?: string }} eventData
 * @returns {Promise<object>} created event
 */
export async function createCalendarEvent(tokens, { title, description, startTime, endTime, address }) {
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

  const event = {
    summary: `Tandem: ${title}`,
    description: description || '',
    start: {
      dateTime: new Date(startTime).toISOString(),
      timeZone: 'America/New_York',
    },
    end: {
      dateTime: endTime
        ? new Date(endTime).toISOString()
        : new Date(new Date(startTime).getTime() + 60 * 60 * 1000).toISOString(), // default 1h
      timeZone: 'America/New_York',
    },
    location: address || undefined,
  };

  const result = await calendar.events.insert({
    calendarId: 'primary',
    requestBody: event,
  });

  return result.data;
}

/**
 * Delete a calendar event by ID.
 * @param {object} tokens
 * @param {string} eventId
 */
export async function deleteCalendarEvent(tokens, eventId) {
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
  await calendar.events.delete({
    calendarId: 'primary',
    eventId,
  });
}

/**
 * Check for conflicts in a given time range.
 * @param {object} tokens
 * @param {string|Date} startTime
 * @param {string|Date} endTime
 * @returns {Promise<object[]>} array of conflicting events
 */
export async function checkConflicts(tokens, startTime, endTime) {
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
  const result = await calendar.events.list({
    calendarId: 'primary',
    timeMin: new Date(startTime).toISOString(),
    timeMax: new Date(endTime).toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
  });

  return result.data.items || [];
}
```

- [ ] **Step 4: Commit**

```bash
git add backend/src/services/calendarService.js backend/src/config/env.js backend/package.json backend/package-lock.json
git commit -m "feat: add Google Calendar service (OAuth, create/delete events, conflict check)"
```

---

## Phase 7: Backend Validation Middleware

### Task 10: Create Validation Middleware

**Files:**
- Create: `backend/src/middleware/validation.js`

- [ ] **Step 1: Create validation.js**

```javascript
// backend/src/middleware/validation.js

/**
 * Express middleware factory — validates that req.body contains all required fields.
 * @param {string[]} requiredFields
 * @returns {import('express').RequestHandler}
 */
export function requireFields(...requiredFields) {
  return (req, res, next) => {
    const missing = requiredFields.filter((f) => req.body[f] == null || req.body[f] === '');
    if (missing.length > 0) {
      return res.status(400).json({
        error: `Missing required fields: ${missing.join(', ')}`,
      });
    }
    next();
  };
}

/**
 * Validates a score is an integer between 1 and 100.
 */
export function validateScore(req, res, next) {
  const { score } = req.body;
  if (!Number.isInteger(score) || score < 1 || score > 100) {
    return res.status(400).json({ error: 'Score must be an integer between 1 and 100' });
  }
  next();
}

/**
 * Validates that a numeric route param is a positive integer.
 * @param {string} paramName
 */
export function validateIdParam(paramName) {
  return (req, res, next) => {
    const value = parseInt(req.params[paramName], 10);
    if (isNaN(value) || value < 1) {
      return res.status(400).json({ error: `Invalid ${paramName}` });
    }
    next();
  };
}
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/middleware/validation.js
git commit -m "feat: add request validation middleware (requireFields, validateScore, validateIdParam)"
```

---

## Phase 8: Backend Tests

### Task 11: Set Up Test Infrastructure

**Files:**
- Create: `backend/tests/setup.js`
- Modify: `backend/package.json` (jest config)

- [ ] **Step 1: Create test setup file**

```javascript
// backend/tests/setup.js
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

// Use a test database (same credentials, different DB name or same DB with cleanup)
const pool = new Pool(
  process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432', 10),
        database: process.env.DB_NAME || 'tandem_db',
        user: process.env.DB_USER || 'tandem',
        password: process.env.DB_PASSWORD || '',
      }
);

/**
 * Clean all test data from tables (preserves schema).
 * Run between tests to ensure isolation.
 */
export async function cleanDatabase() {
  await pool.query(`
    DELETE FROM tinder_session_activities;
    DELETE FROM tinder_sessions;
    DELETE FROM completion_log;
    DELETE FROM scheduled_activities;
    DELETE FROM activity_scores;
    DELETE FROM activity_tags;
    DELETE FROM notifications;
    DELETE FROM suggestions;
    DELETE FROM remember_entries;
    DELETE FROM activities;
    DELETE FROM tags WHERE is_predefined = false;
    DELETE FROM users;
  `);
}

/**
 * Create a test user and return { id, username, token }.
 */
export async function createTestUser(username = 'testuser', pin = '1234') {
  const bcrypt = await import('bcryptjs');
  const jwt = await import('jsonwebtoken');
  const { config } = await import('../src/config/env.js');

  const hashedPin = await bcrypt.default.hash(pin, 10);
  const result = await pool.query(
    'INSERT INTO users (username, pin_hash) VALUES ($1, $2) RETURNING id, username',
    [username, hashedPin]
  );
  const user = result.rows[0];
  const token = jwt.default.sign({ id: user.id, username: user.username }, config.jwt.secret, {
    expiresIn: config.jwt.expiresIn,
  });
  return { id: user.id, username: user.username, token };
}

export { pool };

export async function closePool() {
  await pool.end();
}
```

- [ ] **Step 2: Add jest config to package.json**

In `backend/package.json`, add at the top level:

```json
"jest": {
  "transform": {},
  "testEnvironment": "node",
  "testMatch": ["**/tests/**/*.test.js"],
  "setupFilesAfterSetup": [],
  "moduleFileExtensions": ["js", "mjs"]
}
```

Note: Since the project uses `"type": "module"`, jest needs the `--experimental-vm-modules` flag. Update the test script:

```json
"test": "NODE_OPTIONS='--experimental-vm-modules' jest --runInBand"
```

- [ ] **Step 3: Commit**

```bash
git add backend/tests/setup.js backend/package.json
git commit -m "chore: add test infrastructure (setup, cleanup, test user helper)"
```

---

### Task 12: Write Activity Service Tests

**Files:**
- Create: `backend/tests/activities.test.js`

- [ ] **Step 1: Create activities.test.js**

```javascript
// backend/tests/activities.test.js
import { cleanDatabase, createTestUser, pool, closePool } from './setup.js';
import {
  createActivity,
  getAllActivities,
  updateActivity,
  deleteActivity,
  archiveActivity,
} from '../src/services/activityService.js';

let user1, user2;

beforeAll(async () => {
  await cleanDatabase();
  user1 = await createTestUser('alice', '1111');
  user2 = await createTestUser('bob', '2222');
});

afterAll(async () => {
  await cleanDatabase();
  await closePool();
});

describe('createActivity', () => {
  it('creates an activity with required fields and sets status to ReadyForScoring', async () => {
    const activity = await createActivity(
      { title: 'Dinner', effort_level: 'Low' },
      user1.id
    );
    expect(activity.id).toBeDefined();
    expect(activity.title).toBe('Dinner');
    expect(activity.effort_level).toBe('Low');
    expect(activity.status).toBe('ReadyForScoring');
    expect(activity.created_by_user_id).toBe(user1.id);
  });

  it('creates an activity with tags', async () => {
    const activity = await createActivity(
      { title: 'Hiking', effort_level: 'High', tags: ['Adventure', 'Exercise'] },
      user1.id
    );
    expect(activity.tags).toContain('Adventure');
    expect(activity.tags).toContain('Exercise');
  });

  it('sets privacy to Shared by default', async () => {
    const activity = await createActivity(
      { title: 'Default Privacy', effort_level: 'Medium' },
      user1.id
    );
    expect(activity.privacy).toBe('Shared');
  });
});

describe('getAllActivities', () => {
  it('returns shared activities to any user', async () => {
    const activities = await getAllActivities(user2.id);
    expect(activities.length).toBeGreaterThan(0);
  });

  it('hides private activities from other users', async () => {
    await createActivity(
      { title: 'Secret', effort_level: 'Low', privacy: 'Private' },
      user1.id
    );
    const activities = await getAllActivities(user2.id);
    expect(activities.find((a) => a.title === 'Secret')).toBeUndefined();
  });

  it('shows private activities to their creator', async () => {
    const activities = await getAllActivities(user1.id);
    expect(activities.find((a) => a.title === 'Secret')).toBeDefined();
  });

  it('filters by effort_level', async () => {
    const activities = await getAllActivities(user1.id, { effort_level: 'High' });
    expect(activities.every((a) => a.effort_level === 'High')).toBe(true);
  });
});

describe('updateActivity', () => {
  it('updates an activity title', async () => {
    const activity = await createActivity(
      { title: 'Old Name', effort_level: 'Low' },
      user1.id
    );
    const updated = await updateActivity(activity.id, { title: 'New Name' }, user1.id);
    expect(updated.title).toBe('New Name');
  });

  it('prevents editing private activities by non-creator', async () => {
    const activity = await createActivity(
      { title: 'Private Edit', effort_level: 'Low', privacy: 'Private' },
      user1.id
    );
    await expect(updateActivity(activity.id, { title: 'Hacked' }, user2.id)).rejects.toThrow('Only the creator');
  });
});

describe('deleteActivity', () => {
  it('prevents non-creator from deleting', async () => {
    const activity = await createActivity(
      { title: 'DeleteTest', effort_level: 'Low' },
      user1.id
    );
    await expect(deleteActivity(activity.id, user2.id)).rejects.toThrow('Only the creator');
  });

  it('allows creator to delete', async () => {
    const activity = await createActivity(
      { title: 'ToDelete', effort_level: 'Low' },
      user1.id
    );
    await deleteActivity(activity.id, user1.id);
    const result = await pool.query('SELECT id FROM activities WHERE id = $1', [activity.id]);
    expect(result.rows.length).toBe(0);
  });
});

describe('archiveActivity', () => {
  it('archives an activity', async () => {
    const activity = await createActivity(
      { title: 'ToArchive', effort_level: 'Low' },
      user1.id
    );
    const archived = await archiveActivity(activity.id, user1.id);
    expect(archived.status).toBe('Archived');
  });
});
```

- [ ] **Step 2: Run tests**

Run: `cd /home/jimby/tandem/backend && npm test -- tests/activities.test.js`

Expected: All tests pass.

- [ ] **Step 3: Commit**

```bash
git add backend/tests/activities.test.js
git commit -m "test: add activity service tests (create, list, update, delete, archive)"
```

---

### Task 13: Write Scoring Service Tests

**Files:**
- Create: `backend/tests/scores.test.js`

- [ ] **Step 1: Create scores.test.js**

```javascript
// backend/tests/scores.test.js
import { cleanDatabase, createTestUser, closePool } from './setup.js';
import { createActivity } from '../src/services/activityService.js';
import {
  scoreActivity,
  getActivityScores,
  getReadyToScoreActivities,
  getUserScore,
} from '../src/services/scoreService.js';

let user1, user2;

beforeAll(async () => {
  await cleanDatabase();
  user1 = await createTestUser('scorer1', '1111');
  user2 = await createTestUser('scorer2', '2222');
});

afterAll(async () => {
  await cleanDatabase();
  await closePool();
});

describe('scoreActivity', () => {
  it('scores an activity and returns the score record', async () => {
    const activity = await createActivity({ title: 'Score Test', effort_level: 'Low' }, user1.id);
    const result = await scoreActivity(activity.id, user2.id, 75);
    expect(result.scoreRecord.score).toBe(75);
    expect(result.bothScored).toBe(false);
  });

  it('transitions to ReadyForSchedule when both users score', async () => {
    const activity = await createActivity({ title: 'Both Score', effort_level: 'Medium' }, user1.id);
    await scoreActivity(activity.id, user1.id, 60);
    const result = await scoreActivity(activity.id, user2.id, 80);
    expect(result.bothScored).toBe(true);
    expect(result.activity.status).toBe('ReadyForSchedule');
  });

  it('rejects invalid scores', async () => {
    const activity = await createActivity({ title: 'Bad Score', effort_level: 'Low' }, user1.id);
    await expect(scoreActivity(activity.id, user1.id, 0)).rejects.toThrow('Score must be');
    await expect(scoreActivity(activity.id, user1.id, 101)).rejects.toThrow('Score must be');
  });
});

describe('getActivityScores', () => {
  it('hides other user score until both have scored', async () => {
    const activity = await createActivity({ title: 'Hidden Score', effort_level: 'Low' }, user1.id);
    await scoreActivity(activity.id, user1.id, 50);

    const result = await getActivityScores(activity.id, user2.id);
    expect(result.bothScored).toBe(false);
    expect(result.scores.length).toBe(0); // user2 hasn't scored, sees nothing
  });

  it('shows both scores and average after both scored', async () => {
    const activity = await createActivity({ title: 'Both Visible', effort_level: 'Low' }, user1.id);
    await scoreActivity(activity.id, user1.id, 40);
    await scoreActivity(activity.id, user2.id, 80);

    const result = await getActivityScores(activity.id, user1.id);
    expect(result.bothScored).toBe(true);
    expect(result.scores.length).toBe(2);
    expect(result.average).toBe(60);
  });
});

describe('getReadyToScoreActivities', () => {
  it('returns activities user has not scored', async () => {
    const activity = await createActivity({ title: 'Unscoredish', effort_level: 'Low' }, user1.id);
    const ready = await getReadyToScoreActivities(user2.id);
    expect(ready.find((a) => a.id === activity.id)).toBeDefined();
  });

  it('excludes activities user has already scored', async () => {
    const activity = await createActivity({ title: 'Already Scored', effort_level: 'Low' }, user1.id);
    await scoreActivity(activity.id, user2.id, 50);
    const ready = await getReadyToScoreActivities(user2.id);
    expect(ready.find((a) => a.id === activity.id)).toBeUndefined();
  });
});

describe('getUserScore', () => {
  it('returns null if user has not scored', async () => {
    const activity = await createActivity({ title: 'No Score', effort_level: 'Low' }, user1.id);
    const score = await getUserScore(activity.id, user2.id);
    expect(score).toBeNull();
  });

  it('returns the score record if user has scored', async () => {
    const activity = await createActivity({ title: 'Has Score', effort_level: 'Low' }, user1.id);
    await scoreActivity(activity.id, user1.id, 88);
    const score = await getUserScore(activity.id, user1.id);
    expect(score.score).toBe(88);
  });
});
```

- [ ] **Step 2: Run tests**

Run: `cd /home/jimby/tandem/backend && npm test -- tests/scores.test.js`

Expected: All tests pass.

- [ ] **Step 3: Commit**

```bash
git add backend/tests/scores.test.js
git commit -m "test: add scoring service tests (score, transition, visibility, ready list)"
```

---

### Task 14: Write Schedule Service Tests

**Files:**
- Create: `backend/tests/schedule.test.js`

- [ ] **Step 1: Create schedule.test.js**

```javascript
// backend/tests/schedule.test.js
import { cleanDatabase, createTestUser, closePool } from './setup.js';
import { createActivity } from '../src/services/activityService.js';
import {
  proposeSchedule,
  confirmSchedule,
  cancelSchedule,
  getScheduledActivities,
  getNextUpcoming,
} from '../src/services/scheduleService.js';

let user1, user2;

beforeAll(async () => {
  await cleanDatabase();
  user1 = await createTestUser('sched1', '1111');
  user2 = await createTestUser('sched2', '2222');
});

afterAll(async () => {
  await cleanDatabase();
  await closePool();
});

describe('proposeSchedule', () => {
  it('creates a pending schedule and sets activity status to Scheduled', async () => {
    const activity = await createActivity({ title: 'ScheduleMe', effort_level: 'Low' }, user1.id);
    const futureTime = new Date(Date.now() + 86400000).toISOString(); // tomorrow
    const schedule = await proposeSchedule(activity.id, futureTime, user1.id);

    expect(schedule.status).toBe('Pending');
    expect(schedule.proposed_by_user_id).toBe(user1.id);
  });

  it('calculates end_time from duration_minutes', async () => {
    const activity = await createActivity(
      { title: 'WithDuration', effort_level: 'Low', duration_minutes: 90 },
      user1.id
    );
    const futureTime = new Date(Date.now() + 86400000).toISOString();
    const schedule = await proposeSchedule(activity.id, futureTime, user1.id);

    expect(schedule.end_time).not.toBeNull();
    const diff = new Date(schedule.end_time) - new Date(schedule.proposed_time);
    expect(diff).toBe(90 * 60 * 1000);
  });
});

describe('confirmSchedule', () => {
  it('confirms a schedule by the other user', async () => {
    const activity = await createActivity({ title: 'ConfirmMe', effort_level: 'Low' }, user1.id);
    const futureTime = new Date(Date.now() + 86400000).toISOString();
    const schedule = await proposeSchedule(activity.id, futureTime, user1.id);

    const confirmed = await confirmSchedule(schedule.id, user2.id);
    expect(confirmed.status).toBe('Confirmed');
    expect(confirmed.confirmed_by_user_id).toBe(user2.id);
  });

  it('prevents self-confirmation', async () => {
    const activity = await createActivity({ title: 'SelfConfirm', effort_level: 'Low' }, user1.id);
    const futureTime = new Date(Date.now() + 86400000).toISOString();
    const schedule = await proposeSchedule(activity.id, futureTime, user1.id);

    await expect(confirmSchedule(schedule.id, user1.id)).rejects.toThrow('cannot confirm your own');
  });
});

describe('cancelSchedule', () => {
  it('cancels a schedule and restores activity to ReadyForSchedule', async () => {
    const activity = await createActivity({ title: 'CancelMe', effort_level: 'Low' }, user1.id);
    const futureTime = new Date(Date.now() + 86400000).toISOString();
    const schedule = await proposeSchedule(activity.id, futureTime, user1.id);

    const cancelled = await cancelSchedule(schedule.id, user1.id);
    expect(cancelled.status).toBe('Cancelled');
  });
});

describe('getScheduledActivities', () => {
  it('returns pending and confirmed schedules', async () => {
    const schedules = await getScheduledActivities(user1.id);
    expect(Array.isArray(schedules)).toBe(true);
  });
});

describe('getNextUpcoming', () => {
  it('returns the next confirmed schedule or null', async () => {
    const result = await getNextUpcoming();
    // May or may not have a confirmed schedule — just verify it doesn't throw
    expect(result === null || typeof result === 'object').toBe(true);
  });
});
```

- [ ] **Step 2: Run tests**

Run: `cd /home/jimby/tandem/backend && npm test -- tests/schedule.test.js`

Expected: All tests pass.

- [ ] **Step 3: Commit**

```bash
git add backend/tests/schedule.test.js
git commit -m "test: add schedule service tests (propose, confirm, cancel, get)"
```

---

### Task 15: Write Tinder Service Tests

**Files:**
- Create: `backend/tests/tinder.test.js`

- [ ] **Step 1: Create tinder.test.js**

```javascript
// backend/tests/tinder.test.js
import { cleanDatabase, createTestUser, closePool } from './setup.js';
import { createActivity } from '../src/services/activityService.js';
import {
  createSession,
  joinSession,
  castVote,
  getSession,
  completeSession,
  getActiveSession,
} from '../src/services/tinderService.js';

let user1, user2;

beforeAll(async () => {
  await cleanDatabase();
  user1 = await createTestUser('tinder1', '1111');
  user2 = await createTestUser('tinder2', '2222');

  // Create some activities to populate sessions
  await createActivity({ title: 'Hiking', effort_level: 'High', location_type: 'Outdoor' }, user1.id);
  await createActivity({ title: 'Movie Night', effort_level: 'Low', location_type: 'Home' }, user1.id);
  await createActivity({ title: 'Cooking', effort_level: 'Medium', location_type: 'Home' }, user1.id);
  await createActivity({ title: 'Park Walk', effort_level: 'Low', location_type: 'Outdoor' }, user1.id);
});

afterAll(async () => {
  await cleanDatabase();
  await closePool();
});

describe('createSession', () => {
  it('creates a session with Waiting status and populates activities', async () => {
    const session = await createSession(user1.id, {});
    expect(session.status).toBe('Waiting');
    expect(session.activities.length).toBeGreaterThan(0);
    expect(session.activities.length).toBeLessThanOrEqual(20);
  });

  it('filters activities by effort_level', async () => {
    const session = await createSession(user1.id, { effort_level: 'Low' });
    expect(session.activities.every((a) => a.effort_level === 'Low')).toBe(true);
  });
});

describe('joinSession', () => {
  it('sets session status to Active', async () => {
    const session = await createSession(user1.id, {});
    const joined = await joinSession(session.id, user2.id);
    expect(joined.status).toBe('Active');
  });

  it('rejects joining a non-Waiting session', async () => {
    const session = await createSession(user1.id, {});
    await joinSession(session.id, user2.id); // now Active
    await expect(joinSession(session.id, user2.id)).rejects.toThrow('no longer available');
  });
});

describe('castVote', () => {
  it('records a vote for the session creator as user1_vote', async () => {
    const session = await createSession(user1.id, {});
    await joinSession(session.id, user2.id);
    const activityId = session.activities[0].id;

    const result = await castVote(session.id, activityId, user1.id, 'yes');
    expect(result.vote.user1_vote).toBe('yes');
  });

  it('records a vote for the joiner as user2_vote', async () => {
    const session = await createSession(user1.id, {});
    await joinSession(session.id, user2.id);
    const activityId = session.activities[0].id;

    const result = await castVote(session.id, activityId, user2.id, 'no');
    expect(result.vote.user2_vote).toBe('no');
  });

  it('advances activity with OR logic (either yes)', async () => {
    const session = await createSession(user1.id, {});
    await joinSession(session.id, user2.id);
    const activityId = session.activities[0].id;

    await castVote(session.id, activityId, user1.id, 'no');
    const result = await castVote(session.id, activityId, user2.id, 'yes');
    expect(result.advanced).toBe(true);
  });
});

describe('getSession', () => {
  it('returns session with activities', async () => {
    const created = await createSession(user1.id, {});
    const session = await getSession(created.id);
    expect(session.id).toBe(created.id);
    expect(session.activities.length).toBeGreaterThan(0);
  });
});

describe('completeSession', () => {
  it('sets session status to Complete', async () => {
    const session = await createSession(user1.id, {});
    await joinSession(session.id, user2.id);

    // Vote yes on first activity
    if (session.activities.length > 0) {
      await castVote(session.id, session.activities[0].id, user1.id, 'yes');
    }

    const completed = await completeSession(session.id);
    expect(completed.status).toBe('Complete');
  });
});

describe('getActiveSession', () => {
  it('returns null when no active sessions', async () => {
    await cleanDatabase();
    user1 = await createTestUser('tinder1b', '1111');
    user2 = await createTestUser('tinder2b', '2222');
    const result = await getActiveSession();
    expect(result).toBeNull();
  });

  it('returns a waiting session', async () => {
    await createActivity({ title: 'Test', effort_level: 'Low' }, user1.id);
    await createSession(user1.id, {});
    const result = await getActiveSession();
    expect(result).not.toBeNull();
    expect(result.status).toBe('Waiting');
  });
});
```

- [ ] **Step 2: Run tests**

Run: `cd /home/jimby/tandem/backend && npm test -- tests/tinder.test.js`

Expected: All tests pass.

- [ ] **Step 3: Commit**

```bash
git add backend/tests/tinder.test.js
git commit -m "test: add tinder service tests (create, join, vote, complete sessions)"
```

---

## Phase 9: Final Polish

### Task 16: Rebuild and Verify Docker

- [ ] **Step 1: Rebuild both containers**

Run:
```bash
cd /home/jimby/tandem
docker compose build
docker compose up -d
```

- [ ] **Step 2: Verify backend starts with new tinder routes**

Run: `docker logs tandem_backend --tail 10`

Expected: Server starts without errors, shows `[app] Tandem API listening on port 5000`.

- [ ] **Step 3: Verify frontend builds successfully**

Run: `docker logs tandem_frontend --tail 10`

Expected: No build errors.

- [ ] **Step 4: Run backend tests inside container**

Run: `docker exec tandem_backend npm test`

Expected: All tests pass.

- [ ] **Step 5: Commit any remaining fixes**

```bash
git add -A
git commit -m "chore: final build verification and fixes"
```

---

## Self-Review Checklist

### Spec Coverage
- [x] Tinder "Right Now" mode — Tasks 1-5 (backend service, controller, routes, frontend slice, components, socket events)
- [x] Calendar integration — Task 9 (calendarService.js with OAuth, CRUD, conflict checking)
- [x] Scoring Redux state — Task 6 (scoresSlice.js, WeViewPage fix)
- [x] Notification settings — Task 7 (NotificationSettings.jsx with toggle prefs)
- [x] Backend tests — Tasks 11-15 (setup, activities, scores, schedule, tinder)
- [x] Validation middleware — Task 10
- [x] HistoryPage field name fix — Task 8

### Missing from plan (intentionally excluded as low-value)
- Custom hooks (useActivities, useAuth, useNotifications) — not needed; components use `useSelector`/`useDispatch` directly, which is the standard Redux Toolkit pattern
- Utility files (dateHelpers, filterHelpers, tagHelpers, validators) — logic is inline in components and services; extracting would be premature abstraction
- storage.js service — localStorage calls are simple one-liners in authSlice and NotificationSettings
- animations.css — Tailwind's `transition-*` classes handle all current animations
- HistoryTab.jsx — HistoryPage.jsx already serves this purpose as a full page
- SettingsMenu.jsx — SettingsPage.jsx already contains the settings layout
- Dedicated model files — codebase uses services + raw SQL; adding a model layer would be a major architectural change with no benefit for this app size

### Type/Name Consistency
- All tinder service functions match controller calls exactly
- Redux slice action names match socket event names
- API routes match frontend API calls
- Database column names (effort_level, location_type, etc.) used consistently
