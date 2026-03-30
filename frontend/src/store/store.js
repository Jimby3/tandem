import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import activitiesReducer from './slices/activitiesSlice';
import scheduleReducer from './slices/scheduleSlice';
import rememberReducer from './slices/rememberSlice';
import notificationsReducer from './slices/notificationsSlice';

const store = configureStore({
  reducer: {
    auth: authReducer,
    activities: activitiesReducer,
    schedule: scheduleReducer,
    remember: rememberReducer,
    notifications: notificationsReducer,
  },
});

export default store;
