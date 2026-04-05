// backend/src/api/calendar/oauth.js
import { Router } from 'express';
import crypto from 'crypto';
import { authenticateToken } from '../../middleware/auth.js';
import {
  getAuthUrl,
  handleOAuthCallback,
  disconnectCalendar,
} from '../../services/calendarService.js';
import CalendarToken from '../../models/CalendarToken.js';
import db from '../../config/database.js';

const router = Router();

function getOAuthStateSecret() {
  return process.env.OAUTH_STATE_SECRET || process.env.SESSION_SECRET || process.env.JWT_SECRET || 'tandem-oauth-state-secret';
}

function createStateToken(userId, timezone) {
  const nonce = crypto.randomBytes(16).toString('hex');
  const issuedAt = Date.now();
  const tz = typeof timezone === 'string' ? timezone : '';
  const payload = `${userId}:${nonce}:${issuedAt}:${tz}`;
  const signature = crypto
    .createHmac('sha256', getOAuthStateSecret())
    .update(payload)
    .digest('hex');
  return `${nonce}.${issuedAt}.${signature}`;
}

function verifyStateToken(token, userId, timezone) {
  if (typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;

  const [nonce, issuedAtRaw, signature] = parts;
  if (!nonce || !issuedAtRaw || !signature) return false;
  const issuedAt = Number.parseInt(issuedAtRaw, 10);
  if (!Number.isFinite(issuedAt)) return false;

  // 20 minute validity window
  if (Date.now() - issuedAt > 20 * 60 * 1000) return false;

  const tz = typeof timezone === 'string' ? timezone : '';
  const payload = `${userId}:${nonce}:${issuedAt}:${tz}`;
  const expected = crypto
    .createHmac('sha256', getOAuthStateSecret())
    .update(payload)
    .digest('hex');
  return expected === signature;
}

function getFrontendUrl(req) {
  if (process.env.FRONTEND_URL) {
    return process.env.FRONTEND_URL;
  }

  const allowedOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (allowedOrigins.length > 0) {
    return allowedOrigins[0];
  }

  const requestOrigin = req.get('origin');
  if (requestOrigin) {
    return requestOrigin;
  }

  return 'http://localhost:3000';
}

/**
 * POST /api/calendar/connect
 * Returns Google OAuth2 URL for user to authorize calendar access
 */
router.post('/connect', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const timezone =
      typeof req.body?.timezone === 'string' && req.body.timezone.trim()
        ? req.body.timezone.trim()
        : null;
    
    const csrfToken = createStateToken(userId, timezone);
    
    const authUrl = getAuthUrl(userId, csrfToken, timezone);
    
    res.json({
      success: true,
      authUrl,
      message: 'Redirect user to this URL to authorize calendar access',
    });
  } catch (error) {
    console.error('Calendar connect error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate authorization URL',
      error: error.message,
    });
  }
});

/**
 * GET /api/calendar/callback
 * Handles OAuth2 callback from Google
 * Query params: code, state (contains userId + CSRF token), timezone
 * Note: This endpoint is public (no auth) because Google redirects here
 */
router.get('/callback', async (req, res) => {
  try {
    const { code, state: stateParam, timezone } = req.query;

    if (!code) {
      return res.status(400).send(`
        <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
          <h2>❌ Authorization Failed</h2>
          <p>Missing authorization code from Google</p>
          <p><a href="/">Return to Tandem</a></p>
        </body></html>
      `);
    }

    // Parse state parameter
    let state;
    try {
      state = JSON.parse(stateParam);
    } catch (e) {
      return res.status(400).send(`
        <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
          <h2>❌ Invalid State</h2>
          <p>Malformed state parameter</p>
          <p><a href="/">Return to Tandem</a></p>
        </body></html>
      `);
    }

    const parsedUserId = Number(state?.userId);
    const parsedCsrf = typeof state?.csrf === 'string' ? state.csrf : '';
    const stateTimezone = typeof state?.timezone === 'string' ? state.timezone : null;

    if (!Number.isInteger(parsedUserId) || !parsedCsrf) {
      return res.status(400).send(`
        <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
          <h2>❌ Invalid State</h2>
          <p>Missing userId or CSRF token in state</p>
          <p><a href="/">Return to Tandem</a></p>
        </body></html>
      `);
    }

    const tzFromQuery = typeof timezone === 'string' && timezone.trim() ? timezone.trim() : null;
    const tzFromState =
      typeof stateTimezone === 'string' && stateTimezone.trim() ? stateTimezone.trim() : null;
    const detectedTimezone = tzFromQuery || tzFromState;

    if (!verifyStateToken(parsedCsrf, parsedUserId, detectedTimezone)) {
      console.error('CSRF validation failed for OAuth callback');
      return res.status(403).send(`
        <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
          <h2>❌ Security Validation Failed</h2>
          <p>OAuth validation failed or expired. Please reconnect your calendar.</p>
          <p><a href="/">Return to Tandem</a></p>
        </body></html>
      `);
    }

    const token = await handleOAuthCallback(code, parsedUserId, detectedTimezone);

    // Success - redirect back to frontend settings
    const frontendUrl = getFrontendUrl(req);
    
    res.send(`
      <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
        <h2>✅ Calendar Connected!</h2>
        <p>Your Google Calendar is now connected to Tandem.</p>
        <p>Redirecting you back...</p>
        <script>
          setTimeout(() => {
            window.location.href = '${frontendUrl}/settings';
          }, 1500);
        </script>
      </body></html>
    `);
  } catch (error) {
    console.error('Calendar callback error:', error);
    const frontendUrl = getFrontendUrl(req);
    res.status(500).send(`
      <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
        <h2>❌ Connection Failed</h2>
        <p>${error.message}</p>
        <p><a href="${frontendUrl}">Return to Tandem</a></p>
      </body></html>
    `);
  }
});

/**
 * GET /api/calendar/status
 * Get current calendar connection status for user
 */
router.get('/status', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const token = await CalendarToken.findOne(userId);

    if (!token) {
      return res.status(404).json({
        success: false,
        connected: false,
        message: 'No calendar connection found',
      });
    }

    // Get user timezone
    const result = await db.query('SELECT timezone FROM users WHERE id = $1', [userId]);
    const userTimezone = result.rows[0]?.timezone || null;

    res.json({
      success: true,
      connected: true,
      connectedAt: token.created_at,
      provider: token.provider,
      timezone: userTimezone,
    });
  } catch (error) {
    console.error('Calendar status error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch calendar status',
      error: error.message,
    });
  }
});

/**
 * PUT /api/calendar/timezone
 * Update user's calendar timezone
 */
router.put('/timezone', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { timezone } = req.body;

    if (!timezone) {
      return res.status(400).json({
        success: false,
        message: 'Timezone is required',
      });
    }

    // Validate timezone format (basic IANA check)
    if (!timezone.includes('/')) {
      return res.status(400).json({
        success: false,
        message: 'Invalid timezone format. Use IANA format (e.g., America/New_York)',
      });
    }

    await db.query('UPDATE users SET timezone = $1 WHERE id = $2', [timezone, userId]);

    res.json({
      success: true,
      message: 'Timezone updated successfully',
      timezone,
    });
  } catch (error) {
    console.error('Update timezone error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update timezone',
      error: error.message,
    });
  }
});

/**
 * POST /api/calendar/disconnect
 * Removes user's calendar connection
 */
router.post('/disconnect', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const deleted = await disconnectCalendar(userId);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'No calendar connection found',
      });
    }

    res.json({
      success: true,
      message: 'Calendar disconnected successfully',
      connected: false,
    });
  } catch (error) {
    console.error('Calendar disconnect error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to disconnect calendar',
      error: error.message,
    });
  }
});

/**
 * GET /api/calendar/conflicts
 * Check for conflicts in a given time range
 * Query params: startTime, endTime (ISO format)
 */
router.get('/conflicts', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { startTime, endTime } = req.query;

    if (!startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: 'startTime and endTime are required',
      });
    }

    const { checkConflicts } = await import('../../services/calendarService.js');
    const conflicts = await checkConflicts(userId, startTime, endTime);

    res.json(conflicts);
  } catch (error) {
    console.error('Calendar conflicts check error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check calendar conflicts',
      error: error.message,
    });
  }
});

export default router;
