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
