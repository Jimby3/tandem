import { createSlice } from '@reduxjs/toolkit';

let nextId = 0;

const notificationsSlice = createSlice({
  name: 'notifications',
  initialState: {
    items: [],
  },
  reducers: {
    addNotification(state, action) {
      state.items.push({
        id: nextId++,
        type: action.payload.type || 'info',
        message: action.payload.message,
        timestamp: Date.now(),
      });
    },
    removeNotification(state, action) {
      state.items = state.items.filter((n) => n.id !== action.payload);
    },
    clearNotifications(state) {
      state.items = [];
    },
  },
});

export const { addNotification, removeNotification, clearNotifications } = notificationsSlice.actions;
export default notificationsSlice.reducer;
