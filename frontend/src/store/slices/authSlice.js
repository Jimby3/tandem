import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../services/api';

export const login = createAsyncThunk('auth/login', async ({ username, pin }, { rejectWithValue }) => {
  try {
    const res = await api.post('/auth/login', { username, pin });
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Login failed');
  }
});

export const register = createAsyncThunk('auth/register', async ({ username, pin }, { rejectWithValue }) => {
  try {
    const res = await api.post('/auth/register', { username, pin });
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Registration failed');
  }
});

export const verifyToken = createAsyncThunk('auth/verify', async (_, { rejectWithValue }) => {
  try {
    const res = await api.get('/auth/verify');
    return res.data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.error || 'Token invalid');
  }
});

const initialState = {
  token: localStorage.getItem('token') || null,
  userId: localStorage.getItem('userId') || null,
  username: localStorage.getItem('username') || null,
  loading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout(state) {
      state.token = null;
      state.userId = null;
      state.username = null;
      state.error = null;
      localStorage.removeItem('token');
      localStorage.removeItem('userId');
      localStorage.removeItem('username');
    },
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    // Login
    builder.addCase(login.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(login.fulfilled, (state, action) => {
      state.loading = false;
      state.token = action.payload.token;
      state.userId = action.payload.user?.id ?? action.payload.userId;
      state.username = action.payload.user?.username ?? action.payload.username;
      localStorage.setItem('token', action.payload.token);
      localStorage.setItem('userId', state.userId);
      localStorage.setItem('username', state.username);
    });
    builder.addCase(login.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload;
    });
    // Register
    builder.addCase(register.pending, (state) => {
      state.loading = true;
      state.error = null;
    });
    builder.addCase(register.fulfilled, (state, action) => {
      state.loading = false;
      state.token = action.payload.token;
      state.userId = action.payload.user?.id ?? action.payload.userId;
      state.username = action.payload.user?.username ?? action.payload.username;
      localStorage.setItem('token', action.payload.token);
      localStorage.setItem('userId', state.userId);
      localStorage.setItem('username', state.username);
    });
    builder.addCase(register.rejected, (state, action) => {
      state.loading = false;
      state.error = action.payload;
    });
    // Verify
    builder.addCase(verifyToken.rejected, (state) => {
      state.token = null;
      state.userId = null;
      state.username = null;
      localStorage.removeItem('token');
      localStorage.removeItem('userId');
      localStorage.removeItem('username');
    });
  },
});

export const { logout, clearAuthError } = authSlice.actions;
export default authSlice.reducer;
