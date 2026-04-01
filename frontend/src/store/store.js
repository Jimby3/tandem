import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import activitiesReducer from './slices/activitiesSlice';
import scheduleReducer from './slices/scheduleSlice';
import rememberReducer from './slices/rememberSlice';
import notificationsReducer from './slices/notificationsSlice';
import scoresReducer from './slices/scoresSlice';
import tinderReducer from './slices/tinderSlice';
import settingsReducer from './slices/settingsSlice';
import deletionRequestsReducer from './slices/deletionRequestsSlice';

const store = configureStore({
  reducer: {
    auth: authReducer,
    activities: activitiesReducer,
    schedule: scheduleReducer,
    remember: rememberReducer,
    notifications: notificationsReducer,
    scores: scoresReducer,
    tinder: tinderReducer,
    settings: settingsReducer,
    deletionRequests: deletionRequestsReducer,
  },
});

export default store;
