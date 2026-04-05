import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchPendingDeletionRequests = createAsyncThunk(
  'deletionRequests/fetchPending',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/deletion-requests/pending');
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to fetch deletion requests');
    }
  }
);

export const fetchSentPendingDeletionRequests = createAsyncThunk(
  'deletionRequests/fetchSentPending',
  async (_, { rejectWithValue }) => {
    try {
      const res = await api.get('/deletion-requests/sent-pending');
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to fetch sent deletion requests');
    }
  }
);

export const requestDeletion = createAsyncThunk(
  'deletionRequests/request',
  async ({ activityId, reason }, { rejectWithValue }) => {
    try {
      const res = await api.post(`/deletion-requests/activity/${activityId}`, { reason });
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to send deletion request');
    }
  }
);

export const approveDeletionRequest = createAsyncThunk(
  'deletionRequests/approve',
  async (requestId, { rejectWithValue }) => {
    try {
      await api.patch(`/deletion-requests/${requestId}/approve`);
      return requestId;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to approve request');
    }
  }
);

export const rejectDeletionRequest = createAsyncThunk(
  'deletionRequests/reject',
  async (requestId, { rejectWithValue }) => {
    try {
      await api.patch(`/deletion-requests/${requestId}/reject`);
      return requestId;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to reject request');
    }
  }
);

export const cancelDeletionRequest = createAsyncThunk(
  'deletionRequests/cancel',
  async (requestId, { rejectWithValue }) => {
    try {
      const res = await api.patch(`/deletion-requests/${requestId}/cancel`);
      return res.data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.error || 'Failed to cancel request');
    }
  }
);

const deletionRequestsSlice = createSlice({
  name: 'deletionRequests',
  initialState: { items: [], sentItems: [], loading: false, error: null },
  reducers: {
    socketDeletionRequested(state, action) {
      if (!state.items.some((r) => r.id === action.payload.id)) {
        state.items.push(action.payload);
      }
      if (!state.sentItems.some((r) => r.id === action.payload.id)) {
        state.sentItems.unshift(action.payload);
      }
    },
    socketDeletionApproved(state, action) {
      state.items = state.items.filter((r) => r.id !== action.payload.requestId);
      state.sentItems = state.sentItems.filter((r) => r.id !== action.payload.requestId);
    },
    socketDeletionRejected(state, action) {
      state.items = state.items.filter((r) => r.id !== action.payload.id);
      state.sentItems = state.sentItems.filter((r) => r.id !== action.payload.id);
    },
    socketDeletionCancelled(state, action) {
      state.items = state.items.filter((r) => r.id !== action.payload.id);
      state.sentItems = state.sentItems.filter((r) => r.id !== action.payload.id);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchPendingDeletionRequests.pending, (state) => { state.loading = true; });
    builder.addCase(fetchPendingDeletionRequests.fulfilled, (state, action) => {
      state.loading = false;
      state.items = action.payload;
    });
    builder.addCase(fetchPendingDeletionRequests.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload;
    });
    builder.addCase(fetchSentPendingDeletionRequests.fulfilled, (state, action) => {
      state.sentItems = action.payload;
    });
    builder.addCase(approveDeletionRequest.fulfilled, (state, action) => {
      state.items = state.items.filter((r) => r.id !== action.payload);
      state.sentItems = state.sentItems.filter((r) => r.id !== action.payload);
    });
    builder.addCase(rejectDeletionRequest.fulfilled, (state, action) => {
      state.items = state.items.filter((r) => r.id !== action.payload);
      state.sentItems = state.sentItems.filter((r) => r.id !== action.payload);
    });
    builder.addCase(requestDeletion.fulfilled, (state, action) => {
      if (!state.sentItems.some((r) => r.id === action.payload.id)) {
        state.sentItems.unshift(action.payload);
      }
    });
    builder.addCase(cancelDeletionRequest.fulfilled, (state, action) => {
      state.items = state.items.filter((r) => r.id !== action.payload.id);
      state.sentItems = state.sentItems.filter((r) => r.id !== action.payload.id);
    });
  },
});

export const {
  socketDeletionRequested,
  socketDeletionApproved,
  socketDeletionRejected,
  socketDeletionCancelled,
} = deletionRequestsSlice.actions;
export default deletionRequestsSlice.reducer;
