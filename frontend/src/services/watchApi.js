// frontend/src/services/watchApi.js
import api from './api';

export const getWatchLibrary = () => api.get('/watch/library');
