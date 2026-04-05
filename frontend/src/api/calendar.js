// frontend/src/api/calendar.js
import api from '../services/api';

/**
 * Initiate Google Calendar OAuth2 connection
 * @returns {Promise<{authUrl: string}>}
 */
export async function connectCalendar() {
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const response = await api.post('/api/calendar/connect', { timezone });
  return response.data;
}

/**
 * Get calendar connection status for current user
 * @returns {Promise<{connected: boolean, connectedAt?: string, timezone?: string}>}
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
 * Update user's calendar timezone
 * @param {string} timezone - IANA timezone (e.g., 'America/New_York')
 * @returns {Promise<{success: boolean, timezone: string}>}
 */
export async function updateTimezone(timezone) {
  const response = await api.put('/api/calendar/timezone', { timezone });
  return response.data;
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
