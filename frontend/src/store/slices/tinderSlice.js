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
