import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchSchedules = createAsyncThunk('schedule/fetchAll', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/schedule');
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch schedules');
  }
});

export const proposeSchedule = createAsyncThunk('schedule/propose', async (data, { rejectWithValue }) => {
  try {
    const res = await api.post('/schedule', data);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to propose schedule');
  }
});

export const respondToSchedule = createAsyncThunk('schedule/respond', async ({ id, status }, { rejectWithValue }) => {
  try {
    const res = await api.patch(`/schedule/${id}`, { status });
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to respond to schedule');
  }
});

const initialState = {
  items: [],
  pending: [],
  loading: false,
  error: null,
};

const scheduleSlice = createSlice({
  name: 'schedule',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(fetchSchedules.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchSchedules.fulfilled, (state, action) => {
      state.loading = false;
      const all = action.payload;
      state.items = all.filter((s) => s.status === 'confirmed');
      state.pending = all.filter((s) => s.status === 'pending');
    });
    builder.addCase(fetchSchedules.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload;
    });
    builder.addCase(proposeSchedule.fulfilled, (state, action) => {
      state.pending.push(action.payload);
    });
    builder.addCase(respondToSchedule.fulfilled, (state, action) => {
      const updated = action.payload;
      state.pending = state.pending.filter((s) => s.id !== updated.id);
      if (updated.status === 'confirmed') {
        state.items.push(updated);
      }
    });
  },
});

export default scheduleSlice.reducer;
