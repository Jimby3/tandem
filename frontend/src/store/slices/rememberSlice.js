import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchRememberEntries = createAsyncThunk('remember/fetchAll', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/remember');
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch remember entries');
  }
});

export const createRememberEntry = createAsyncThunk('remember/create', async (entry, { rejectWithValue }) => {
  try {
    const res = await api.post('/remember', entry);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to create entry');
  }
});

export const deleteRememberEntry = createAsyncThunk('remember/delete', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/remember/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to delete entry');
  }
});

const initialState = {
  items: [],
  loading: false,
  error: null,
};

const rememberSlice = createSlice({
  name: 'remember',
  initialState,
  reducers: {
    socketCreated(state, action) {
      const exists = state.items.some((e) => e.id === action.payload.id);
      if (!exists) state.items.unshift(action.payload);
    },
    socketUpdated(state, action) {
      const idx = state.items.findIndex((e) => e.id === action.payload.id);
      if (idx !== -1) state.items[idx] = action.payload;
    },
    socketDeleted(state, action) {
      state.items = state.items.filter((e) => e.id !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchRememberEntries.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchRememberEntries.fulfilled, (state, action) => {
      state.loading = false;
      state.items = action.payload;
    });
    builder.addCase(fetchRememberEntries.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload;
    });
    builder.addCase(createRememberEntry.fulfilled, (state, action) => {
      state.items.unshift(action.payload);
    });
    builder.addCase(deleteRememberEntry.fulfilled, (state, action) => {
      state.items = state.items.filter((e) => e.id !== action.payload);
    });
  },
});

export const { socketCreated, socketUpdated, socketDeleted } = rememberSlice.actions;
export default rememberSlice.reducer;
