import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const fetchActivities = createAsyncThunk('activities/fetchAll', async (params, { rejectWithValue }) => {
  try {
    const res = await api.get('/activities', { params });
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to fetch activities');
  }
});

export const createActivity = createAsyncThunk('activities/create', async (activity, { rejectWithValue }) => {
  try {
    const res = await api.post('/activities', activity);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to create activity');
  }
});

export const updateActivity = createAsyncThunk('activities/update', async ({ id, ...data }, { rejectWithValue }) => {
  try {
    const res = await api.put(`/activities/${id}`, data);
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to update activity');
  }
});

export const deleteActivity = createAsyncThunk('activities/delete', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/activities/${id}`);
    return id;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Failed to delete activity');
  }
});

const initialState = {
  items: [],
  loading: false,
  error: null,
  filters: {
    search: '',
    tags: [],
    effort: null,
    location: null,
    distance: null,
  },
};

const activitiesSlice = createSlice({
  name: 'activities',
  initialState,
  reducers: {
    setFilter(state, action) {
      const { key, value } = action.payload;
      state.filters[key] = value;
    },
    clearFilters(state) {
      state.filters = initialState.filters;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(fetchActivities.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(fetchActivities.fulfilled, (state, action) => {
      state.loading = false;
      state.items = action.payload;
    });
    builder.addCase(fetchActivities.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload;
    });
    builder.addCase(createActivity.fulfilled, (state, action) => {
      if (!state.items.some((a) => a.id === action.payload.id)) {
        state.items.push(action.payload);
      }
    });
    builder.addCase(updateActivity.fulfilled, (state, action) => {
      const idx = state.items.findIndex((a) => a.id === action.payload.id);
      if (idx !== -1) state.items[idx] = action.payload;
    });
    builder.addCase(deleteActivity.fulfilled, (state, action) => {
      state.items = state.items.filter((a) => a.id !== action.payload);
    });
  },
});

export const { setFilter, clearFilters } = activitiesSlice.actions;
export default activitiesSlice.reducer;
