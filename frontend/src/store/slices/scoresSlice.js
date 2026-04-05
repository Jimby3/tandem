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

export const fetchSentPendingScores = createAsyncThunk('scores/fetchSentPending', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/scores/sent-pending');
    return res.data.activities;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch');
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

export const fetchMyScore = createAsyncThunk('scores/fetchMyScore', async (activityId, { rejectWithValue }) => {
  try {
    const res = await api.get(`/scores/activity/${activityId}`);
    const ownScore = Array.isArray(res.data?.scores) ? res.data.scores[0] : null;
    return { activityId, score: ownScore?.score ?? null };
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch score');
  }
});

const initialState = {
  readyToScore: [],
  sentPending: [],
  myScores: {},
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
    builder.addCase(fetchSentPendingScores.fulfilled, (state, action) => {
      state.sentPending = action.payload;
    });
    builder.addCase(fetchMyScore.fulfilled, (state, action) => {
      state.myScores[action.payload.activityId] = action.payload.score;
    });
    builder.addCase(submitScore.fulfilled, (state, action) => {
      // Remove from readyToScore after scoring
      state.readyToScore = state.readyToScore.filter((a) => a.id !== action.payload.activity.id);
      if (action.payload?.score?.activity_id && typeof action.payload?.score?.score === 'number') {
        state.myScores[action.payload.score.activity_id] = action.payload.score.score;
      }
    });
  },
});

export default scoresSlice.reducer;
