// backend/src/services/calendarService.js
import { google } from 'googleapis';
import { config } from '../config/env.js';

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
 * Generate the Google OAuth consent URL.
 * @returns {string}
 */
export function getAuthUrl() {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: ['https://www.googleapis.com/auth/calendar'],
  });
}

/**
 * Exchange an authorization code for tokens.
 * @param {string} code
 * @returns {Promise<object>} tokens object
 */
export async function getTokensFromCode(code) {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
}

/**
 * Create a calendar event for a scheduled activity.
 * @param {object} tokens — { access_token, refresh_token }
 * @param {{ title: string, description?: string, startTime: string|Date, endTime?: string|Date, address?: string }} eventData
 * @returns {Promise<object>} created event
 */
export async function createCalendarEvent(tokens, { title, description, startTime, endTime, address }) {
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

  const event = {
    summary: `Tandem: ${title}`,
    description: description || '',
    start: {
      dateTime: new Date(startTime).toISOString(),
      timeZone: 'America/New_York',
    },
    end: {
      dateTime: endTime
        ? new Date(endTime).toISOString()
        : new Date(new Date(startTime).getTime() + 60 * 60 * 1000).toISOString(), // default 1h
      timeZone: 'America/New_York',
    },
    location: address || undefined,
  };

  const result = await calendar.events.insert({
    calendarId: 'primary',
    requestBody: event,
  });

  return result.data;
}

/**
 * Delete a calendar event by ID.
 * @param {object} tokens
 * @param {string} eventId
 */
export async function deleteCalendarEvent(tokens, eventId) {
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials(tokens);

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
  await calendar.events.delete({
    calendarId: 'primary',
    eventId,
  });
}

/**
 * Check for conflicts in a given time range.
 * @param {object} tokens
 * @param {string|Date} startTime
 * @param {string|Date} endTime
 * @returns {Promise<object[]>} array of conflicting events
 */
export async function checkConflicts(tokens, startTime, endTime) {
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
