import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

// ── Phase computation ────────────────────────────────────────────────────────
// Derives the UI phase from session status + per-user done flags.

function computePhase(session, userId) {
  if (!session) return 'idle';
  const isCreator = String(session.created_by_user_id) === String(userId);
  switch (session.status) {
    case 'Waiting':    return 'lobby';
    case 'Active': {
      const myDone = isCreator ? session.user1_done_swiping : session.user2_done_swiping;
      return myDone ? 'waiting_partner' : 'swiping';
    }
    case 'Finalists':  return 'finalists';
    case 'Tournament': return 'tournament';
    case 'Complete':   return 'results';
    default:           return 'idle';
  }
}

// ── Thunks ───────────────────────────────────────────────────────────────────

export const createTinderSession = createAsyncThunk('tinder/create', async ({ filters, sessionType = 'activity' }, { getState, rejectWithValue }) => {
  try {
    const res = await api.post('/tinder', { filters, session_type: sessionType });
    return { session: res.data, userId: getState().auth.userId, sessionType };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to create session');
  }
});

export const fetchActiveSession = createAsyncThunk('tinder/fetchActive', async (_, { getState, rejectWithValue }) => {
  try {
    const res = await api.get('/tinder/active');
    return { session: res.data, userId: getState().auth.userId };
  } catch (err) {
    if (err.response?.status === 404) return null;
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch session');
  }
});

export const joinTinderSession = createAsyncThunk('tinder/join', async (sessionId, { getState, rejectWithValue }) => {
  try {
    const res = await api.patch(`/tinder/${sessionId}/join`);
    return { session: res.data, userId: getState().auth.userId };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to join session');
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

export const doneSwiping = createAsyncThunk('tinder/done', async (sessionId, { getState, rejectWithValue }) => {
  try {
    const res = await api.patch(`/tinder/${sessionId}/done`);
    return { ...res.data, userId: getState().auth.userId };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to mark done swiping');
  }
});

export const startTournament = createAsyncThunk('tinder/tournamentStart', async (sessionId, { getState, rejectWithValue }) => {
  try {
    const res = await api.post(`/tinder/${sessionId}/tournament/start`);
    return { session: res.data, userId: getState().auth.userId };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to start tournament');
  }
});

export const castTournamentVote = createAsyncThunk('tinder/tournamentVote', async ({ sessionId, activityId }, { getState, rejectWithValue }) => {
  try {
    const res = await api.post(`/tinder/${sessionId}/tournament/vote`, { activityId });
    return { ...res.data, userId: getState().auth.userId };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to vote in tournament');
  }
});

export const cancelTinderSession = createAsyncThunk('tinder/cancel', async (sessionId, { rejectWithValue }) => {
  try {
    await api.patch(`/tinder/${sessionId}/cancel`);
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to cancel session');
  }
});

// ── Slice ────────────────────────────────────────────────────────────────────

const initialState = {
  session: null,
  currentIndex: 0,
  phase: 'idle', // idle | lobby | swiping | waiting_partner | finalists | tournament | results
  sessionType: 'activity', // 'activity' | 'watch'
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
    nextCard(state) {
      state.currentIndex += 1;
    },

    // ── Socket actions ───────────────────────────────────────────────────────

    socketSessionCreated(state, action) {
      // Partner sees the session appear; creator already set this via HTTP response
      if (!state.session) {
        state.session = action.payload;
        state.phase = 'lobby';
      }
    },
    socketSessionJoined(state, action) {
      state.session = action.payload;
      // Recompute phase — the joining user's done flags are both false, so 'swiping'
      if (state.phase !== 'swiping') {
        state.phase = 'swiping';
        state.currentIndex = 0;
      }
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
    socketBothDone(state, action) {
      state.session = action.payload;
      state.phase = 'finalists';
    },
    socketTournamentStarted(state, action) {
      state.session = action.payload;
      state.phase = action.payload.status === 'Complete' ? 'results' : 'tournament';
    },
    socketTournamentVote(state, action) {
      state.session = action.payload;
    },
    socketTournamentSplit(state, action) {
      state.session = action.payload;
    },
    socketTournamentAdvance(state, action) {
      state.session = action.payload;
    },
    socketTournamentComplete(state, action) {
      state.session = action.payload;
      state.phase = 'results';
    },
  },
  extraReducers: (builder) => {
    // ── Create ───────────────────────────────────────────────────────────────
    builder.addCase(createTinderSession.pending, (state) => { state.loading = true; state.error = null; });
    builder.addCase(createTinderSession.fulfilled, (state, action) => {
      state.loading = false;
      state.session = action.payload.session;
      state.sessionType = action.payload.sessionType;
      state.phase = 'lobby';
      state.currentIndex = 0;
    });
    builder.addCase(createTinderSession.rejected, (state, action) => { state.loading = false; state.error = action.payload; });

    // ── Fetch active ─────────────────────────────────────────────────────────
    builder.addCase(fetchActiveSession.fulfilled, (state, action) => {
      if (action.payload) {
        const { session, userId } = action.payload;
        state.session = session;
        state.sessionType = session.session_type || 'activity';
        state.phase = computePhase(session, userId);
      }
    });

    // ── Join ─────────────────────────────────────────────────────────────────
    builder.addCase(joinTinderSession.pending, (state) => { state.loading = true; });
    builder.addCase(joinTinderSession.fulfilled, (state, action) => {
      state.loading = false;
      state.session = action.payload.session;
      state.sessionType = action.payload.session.session_type || 'activity';
      state.phase = 'swiping';
      state.currentIndex = 0;
    });
    builder.addCase(joinTinderSession.rejected, (state, action) => { state.loading = false; state.error = action.payload; });

    // ── Vote ─────────────────────────────────────────────────────────────────
    builder.addCase(castTinderVote.fulfilled, (state, action) => {
      if (!state.session) return;
      const { vote } = action.payload;
      const idx = state.session.activities.findIndex((a) => a.id === vote.activity_id);
      if (idx !== -1) {
        state.session.activities[idx] = { ...state.session.activities[idx], ...vote };
      }
    });

    // ── Done swiping ─────────────────────────────────────────────────────────
    builder.addCase(doneSwiping.fulfilled, (state, action) => {
      const { session, bothDone, userId } = action.payload;
      state.session = session;
      state.phase = bothDone ? 'finalists' : 'waiting_partner';
    });

    // ── Tournament start ─────────────────────────────────────────────────────
    builder.addCase(startTournament.fulfilled, (state, action) => {
      const { session } = action.payload;
      state.session = session;
      state.phase = session.status === 'Complete' ? 'results' : 'tournament';
    });

    // ── Tournament vote ──────────────────────────────────────────────────────
    builder.addCase(castTournamentVote.fulfilled, (state, action) => {
      const { session } = action.payload;
      state.session = session;
      if (action.payload.complete) state.phase = 'results';
    });

    // ── Cancel ───────────────────────────────────────────────────────────────
    builder.addCase(cancelTinderSession.fulfilled, (state) => {
      Object.assign(state, initialState);
    });
  },
});

export const {
  resetTinder,
  nextCard,
  socketSessionCreated,
  socketSessionJoined,
  socketVoteCast,
  socketSessionComplete,
  socketBothDone,
  socketTournamentStarted,
  socketTournamentVote,
  socketTournamentSplit,
  socketTournamentAdvance,
  socketTournamentComplete,
} = tinderSlice.actions;

export default tinderSlice.reducer;
