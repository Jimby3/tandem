// frontend/src/api/calendar.js
import api from '../services/api';

/**
 * Initiate Google Calendar OAuth2 connection
 * @returns {Promise<{authUrl: string}>}
 */
export async function connectCalendar() {
  const response = await api.post('/api/calendar/connect');
  return response.data;
}

/**
 * Get calendar connection status for current user
 * @returns {Promise<{connected: boolean, connectedAt?: string}>}
 */
export async function getCalendarStatus() {
  try {
    const response = await api.get('/api/calendar/status');
    return response.data;
  } catch (error) {
    if (error.response?.status === 404) {
      return { connected: false };
    }
    throw error;
  }
}

/**
 * Disconnect user's calendar
 * @returns {Promise<{success: boolean}>}
 */
export async function disconnectCalendar() {
  const response = await api.post('/api/calendar/disconnect');
  return response.data;
}

/**
 * Handle OAuth callback (called from backend redirect)
 * @param {string} code - Authorization code from Google
 * @returns {Promise<{success: boolean}>}
 */
export async function handleOAuthCallback(code) {
  const response = await api.get(`/api/calendar/callback?code=${code}`);
  return response.data;
}
