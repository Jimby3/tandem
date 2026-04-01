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
    const endpoint = status === 'confirmed' ? `/schedule/${id}/confirm` : `/schedule/${id}/cancel`;
    const res = await api.patch(endpoint);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to respond to schedule');
  }
});

export const fetchPendingSchedules = createAsyncThunk('schedule/fetchPending', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/schedule/pending');
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch pending schedules');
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
  reducers: {
    socketProposed(state, action) {
      const exists = state.pending.some((s) => s.id === action.payload.id);
      if (!exists) state.pending.push(action.payload);
    },
    socketConfirmed(state, action) {
      const updated = action.payload;
      state.pending = state.pending.filter((s) => s.id !== updated.id);
      const idx = state.items.findIndex((s) => s.id === updated.id);
      if (idx !== -1) {
        state.items[idx] = updated;
      } else {
        state.items.push(updated);
      }
    },
    socketCancelled(state, action) {
      const { id } = action.payload;
      state.pending = state.pending.filter((s) => s.id !== id);
      state.items = state.items.filter((s) => s.id !== id);
    },
  },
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
    builder.addCase(fetchPendingSchedules.fulfilled, (state, action) => {
      state.pending = action.payload;
    });
  },
});

export const { socketProposed, socketConfirmed, socketCancelled } = scheduleSlice.actions;
export default scheduleSlice.reducer;
