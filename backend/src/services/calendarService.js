// backend/src/services/calendarService.js
import { google } from 'googleapis';
import { config } from '../config/env.js';
import CalendarToken from '../models/CalendarToken.js';
import db from '../config/database.js';

/**
 * Create an OAuth2 client for Google Calendar API.
 * Requires GOOGLE_CALENDAR_CLIENT_ID, GOOGLE_CALENDAR_CLIENT_SECRET,
 * and GOOGLE_CALENDAR_REDIRECT_URL in environment.
 */
function getOAuth2Client() {
  return new google.auth.OAuth2(
    config.google.clientId,
    config.google.clientSecret,
    config.google.redirectUrl
  );
}

/**
 * Generate the Google OAuth consent URL for a user.
 * @param {number} userId
 * @returns {string}
 */
export function getAuthUrl(userId, csrfToken, timezone = null) {
  const oauth2Client = getOAuth2Client();
  // Keep callback state self-contained so OAuth flow can recover context reliably.
  const state = JSON.stringify({ userId, csrf: csrfToken, timezone });
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/calendar'],
    state, // Pass userId and CSRF token in state for callback
    prompt: 'consent', // Force consent screen to ensure refresh_token
  });
}

/**
 * Handle OAuth2 callback: exchange code for tokens and store in database.
 * @param {string} code - Authorization code from Google
 * @param {number} userId - User ID to associate tokens with
 * @returns {Promise<object>} CalendarToken record
 */
export async function handleOAuthCallback(code, userId, timezone = null) {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);

  // Calculate expiry timestamp in UTC (tokens.expiry_date is already a timestamp)
  const expiryDate = new Date(tokens.expiry_date || Date.now() + 3600 * 1000);

  // Store tokens in database
  const calendarToken = await CalendarToken.create({
    userId,
    provider: 'google',
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiry: expiryDate,
  });

  // Store user's timezone if provided and not already set
  if (timezone) {
    await db.query(
      'UPDATE users SET timezone = $1 WHERE id = $2 AND timezone IS NULL',
      [timezone, userId]
    );
  }

  return calendarToken;
}

/**
 * Refresh access token if expired or expiring soon.
 * @param {number} userId
 * @returns {Promise<object>} Updated CalendarToken record
 */
export async function refreshAccessToken(userId) {
  const token = await CalendarToken.findOne(userId);
  
  if (!token) {
    throw new Error('No calendar token found for user');
  }

  // Check if token needs refresh (expires in < 5 minutes)
  if (!CalendarToken.isExpired(token)) {
    return token; // Token still valid
  }

  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({
    refresh_token: token.refresh_token,
  });

  // Request new access token
  const { credentials } = await oauth2Client.refreshAccessToken();
  
  // Calculate new expiry in UTC (credentials.expiry_date is already a timestamp)
  const expiryDate = new Date(credentials.expiry_date || Date.now() + 3600 * 1000);

  // Update database
  const updatedToken = await CalendarToken.update(userId, {
    accessToken: credentials.access_token,
    refreshToken: credentials.refresh_token || token.refresh_token, // Keep old if not provided
    expiry: expiryDate,
  });

  return updatedToken;
}

/**
 * Disconnect calendar by deleting user's tokens.
 * @param {number} userId
 * @returns {Promise<boolean>}
 */
export async function disconnectCalendar(userId) {
  return await CalendarToken.destroy(userId);
}

/**
 * Get valid tokens for a user, refreshing if necessary.
 * @param {number} userId
 * @returns {Promise<object>} { access_token, refresh_token }
 */
async function getValidTokens(userId) {
  const token = await refreshAccessToken(userId);
  return {
    access_token: token.access_token,
    refresh_token: token.refresh_token,
  };
}

/**
 * Get user's timezone from database, default to UTC if not set.
 * @param {number} userId
 * @returns {Promise<string>} IANA timezone string
 */
async function getUserTimezone(userId) {
  const result = await db.query('SELECT timezone FROM users WHERE id = $1', [userId]);
  return result.rows[0]?.timezone || 'UTC';
}

/**
 * Create a calendar event for a scheduled activity.
 * @param {number} userId
 * @param {{ title: string, description?: string, startTime: string|Date, endTime?: string|Date, address?: string }} eventData
 * @returns {Promise<object>} created event
 */
export async function createCalendarEvent(userId, { title, description, startTime, endTime, address }) {
  const tokens = await getValidTokens(userId);
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
  
  // Get user's timezone for calendar events
  const userTimezone = await getUserTimezone(userId);

  const event = {
    summary: title,
    description: description ?? '',
    start: {
      dateTime: new Date(startTime).toISOString(),
      timeZone: userTimezone,
    },
    end: {
      dateTime: endTime
        ? new Date(endTime).toISOString()
        : new Date(new Date(startTime).getTime() + 60 * 60 * 1000).toISOString(), // default 1h
      timeZone: userTimezone,
    },
  };

  if (address) {
    event.location = address;
  }

  const result = await calendar.events.insert({
    calendarId: 'primary',
    requestBody: event,
  });

  return result.data;
}

/**
 * Delete a calendar event by ID.
 * @param {number} userId
 * @param {string} eventId
 */
export async function deleteCalendarEvent(userId, eventId) {
  const tokens = await getValidTokens(userId);
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
  await calendar.events.delete({
    calendarId: 'primary',
    eventId,
  });
}

/**
 * Update a calendar event (e.g., mark as done).
 * @param {number} userId
 * @param {string} eventId
 * @param {object} updates - Fields to update (e.g., { summary: 'New Title' })
 * @returns {Promise<object>} updated event
 */
export async function updateCalendarEvent(userId, eventId, updates) {
  const tokens = await getValidTokens(userId);
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
  
  // First get the existing event
  const existing = await calendar.events.get({
    calendarId: 'primary',
    eventId,
  });

  // Merge updates with existing event
  const updatedEvent = {
    ...existing.data,
    ...updates,
  };

  const result = await calendar.events.update({
    calendarId: 'primary',
    eventId,
    requestBody: updatedEvent,
  });

  return result.data;
}

/**
 * Check for conflicts in a given time range.
 * @param {number} userId
 * @param {string|Date} startTime
 * @param {string|Date} endTime
 * @returns {Promise<object[]>} array of conflicting events
 */
export async function checkConflicts(userId, startTime, endTime) {
  const tokens = await getValidTokens(userId);
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
  const result = await calendar.events.list({
    calendarId: 'primary',
    timeMin: new Date(startTime).toISOString(),
    timeMax: new Date(endTime).toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
  });

  return result.data.items || [];
}
