import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchSchedules = createAsyncThunk('schedule/fetchAll', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/schedule/upcoming');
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
    const endpoint = status === 'confirmed' ? `/schedule/${id}/confirm` : `/schedule/${id}/decline`;
    const res = await api.patch(endpoint);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to respond to schedule');
  }
});

export const cancelSentSchedule = createAsyncThunk('schedule/cancelSent', async (id, { rejectWithValue }) => {
  try {
    const res = await api.patch(`/schedule/${id}/cancel`);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to cancel schedule');
  }
});

export const editSentSchedule = createAsyncThunk(
  'schedule/editSent',
  async ({ id, proposed_time }, { rejectWithValue }) => {
    try {
      const res = await api.patch(`/schedule/${id}/edit`, { proposed_time });
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to edit pending schedule');
    }
  }
);

export const fetchPendingSchedules = createAsyncThunk('schedule/fetchPending', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/schedule/pending');
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch pending schedules');
  }
});

export const fetchSentPendingSchedules = createAsyncThunk('schedule/fetchSentPending', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/schedule/sent-pending');
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch sent pending schedules');
  }
});

export const markScheduleDone = createAsyncThunk(
  'schedule/markDone',
  async ({ id }, { rejectWithValue }) => {
    try {
      const res = await api.patch(`/schedule/${id}/done`);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to mark schedule done');
    }
  }
);

const initialState = {
  items: [],
  pending: [],
  sentPending: [],
  next: null,
  lastAutoCompletedScheduleId: null,
  loading: false,
  error: null,
};

function removeScheduleById(state, scheduleId) {
  if (scheduleId == null) return;
  state.items = state.items.filter((s) => s.id !== scheduleId);
  state.pending = state.pending.filter((s) => s.id !== scheduleId);
  state.sentPending = state.sentPending.filter((s) => s.id !== scheduleId);
  if (state.next?.id === scheduleId) {
    state.next = null;
  }
}

const scheduleSlice = createSlice({
  name: 'schedule',
  initialState,
  reducers: {
    socketProposed(state, action) {
      const exists = state.pending.some((s) => s.id === action.payload.id);
      if (!exists) state.pending.push(action.payload);
      const sentExists = state.sentPending.some((s) => s.id === action.payload.id);
      if (!sentExists) state.sentPending.push(action.payload);
    },
    socketConfirmed(state, action) {
      const updated = action.payload;
      state.pending = state.pending.filter((s) => s.id !== updated.id);
      state.sentPending = state.sentPending.filter((s) => s.id !== updated.id);
      state.next = updated;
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
      state.sentPending = state.sentPending.filter((s) => s.id !== id);
      state.items = state.items.filter((s) => s.id !== id);
      if (state.next?.id === id) {
        state.next = null;
      }
    },
    socketDeclined(state, action) {
      const { id } = action.payload;
      state.pending = state.pending.filter((s) => s.id !== id);
      state.sentPending = state.sentPending.filter((s) => s.id !== id);
      state.items = state.items.filter((s) => s.id !== id);
    },
    socketAutoCompleted(state, action) {
      const scheduleId = action.payload?.scheduleId ?? action.payload?.id;
      if (scheduleId == null) return;
      state.lastAutoCompletedScheduleId = scheduleId;
      removeScheduleById(state, scheduleId);
    },
    socketProposalExpired(state, action) {
      const expiredIds = Array.isArray(action.payload?.expired)
        ? action.payload.expired
            .map((item) => item?.scheduleId ?? item?.id)
            .filter((id) => id != null)
        : action.payload?.scheduleId != null
          ? [action.payload.scheduleId]
          : [];

      if (expiredIds.length > 0) {
        state.pending = state.pending.filter((s) => !expiredIds.includes(s.id));
        state.sentPending = state.sentPending.filter((s) => !expiredIds.includes(s.id));
        if (state.next && expiredIds.includes(state.next.id)) {
          state.next = null;
        }
        return;
      }

      const now = Date.now();
      state.pending = state.pending.filter((s) => {
        const ts = s.proposed_time || s.scheduled_for;
        return !ts || new Date(ts).getTime() > now;
      });
      state.sentPending = state.sentPending.filter((s) => {
        const ts = s.proposed_time || s.scheduled_for;
        return !ts || new Date(ts).getTime() > now;
      });
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchSchedules.pending, (state) => {
      state.loading = true;
      state.error = null;
      state.lastAutoCompletedScheduleId = null;
    });
    builder.addCase(fetchSchedules.fulfilled, (state, action) => {
      state.loading = false;
      const all = action.payload;
      state.items = all.filter((s) => String(s.status).toLowerCase() === 'confirmed');
      state.pending = all.filter((s) => String(s.status).toLowerCase() === 'pending');
      state.next = all.find((s) => String(s.status).toLowerCase() === 'confirmed') || null;
    });
    builder.addCase(fetchSchedules.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload;
    });
    builder.addCase(proposeSchedule.fulfilled, (state, action) => {
      const schedule = action.payload.schedule ?? action.payload;
      if (!state.sentPending.some((s) => s.id === schedule.id)) {
        state.sentPending.push(schedule);
      }
    });
    builder.addCase(respondToSchedule.fulfilled, (state, action) => {
      const updated = action.payload;
      state.pending = state.pending.filter((s) => s.id !== updated.id);
      state.sentPending = state.sentPending.filter((s) => s.id !== updated.id);
      if (String(updated.status).toLowerCase() === 'confirmed') {
        state.items.push(updated);
        state.next = updated;
      }
    });
    builder.addCase(fetchPendingSchedules.fulfilled, (state, action) => {
      state.pending = action.payload;
    });
    builder.addCase(fetchSentPendingSchedules.fulfilled, (state, action) => {
      state.sentPending = action.payload;
    });
    builder.addCase(cancelSentSchedule.fulfilled, (state, action) => {
      const updated = action.payload;
      state.pending = state.pending.filter((s) => s.id !== updated.id);
      state.sentPending = state.sentPending.filter((s) => s.id !== updated.id);
      state.items = state.items.filter((s) => s.id !== updated.id);
      if (state.next?.id === updated.id) {
        state.next = null;
      }
    });
    builder.addCase(editSentSchedule.fulfilled, (state, action) => {
      const schedule = action.payload.schedule ?? action.payload;
      const idx = state.sentPending.findIndex((s) => s.id === schedule.id);
      if (idx >= 0) {
        state.sentPending[idx] = { ...state.sentPending[idx], ...schedule };
      }
      const pendingIdx = state.pending.findIndex((s) => s.id === schedule.id);
      if (pendingIdx >= 0) {
        state.pending[pendingIdx] = { ...state.pending[pendingIdx], ...schedule };
      }
    });
    builder.addCase(markScheduleDone.pending, (state) => {
      state.error = null;
    });
    builder.addCase(markScheduleDone.fulfilled, (state, action) => {
      const scheduleId = action.payload?.schedule?.id ?? action.payload?.scheduleId ?? action.meta.arg?.id;
      removeScheduleById(state, scheduleId);
    });
    builder.addCase(markScheduleDone.rejected, (state, action) => {
      state.error = action.payload || action.error?.message || 'Failed to mark schedule done';
    });
  },
});

export const {
  socketProposed,
  socketConfirmed,
  socketCancelled,
  socketDeclined,
  socketAutoCompleted,
  socketProposalExpired,
} = scheduleSlice.actions;
export default scheduleSlice.reducer;
