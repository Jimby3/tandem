import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  tinderLabel: localStorage.getItem('tinderLabel') || 'Right Now',
};

const settingsSlice = createSlice({
  name: 'settings',
  initialState,
  reducers: {
    setTinderLabel(state, action) {
      state.tinderLabel = action.payload;
      localStorage.setItem('tinderLabel', action.payload);
    },
  },
});

export const { setTinderLabel } = settingsSlice.actions;
export default settingsSlice.reducer;
