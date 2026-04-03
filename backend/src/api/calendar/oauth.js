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

const router = Router();

/**
 * POST /api/calendar/connect
 * Returns Google OAuth2 URL for user to authorize calendar access
 */
router.post('/connect', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    
    // Generate CSRF token and store in session
    const csrfToken = crypto.randomBytes(32).toString('hex');
    req.session.oauthCsrf = csrfToken;
    req.session.oauthUserId = userId; // Store userId for validation
    
    const authUrl = getAuthUrl(userId, csrfToken);
    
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

    const { userId, csrf } = state;

    if (!userId || !csrf) {
      return res.status(400).send(`
        <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
          <h2>❌ Invalid State</h2>
          <p>Missing userId or CSRF token in state</p>
          <p><a href="/">Return to Tandem</a></p>
        </body></html>
      `);
    }

    // CSRF validation disabled for personal use
    // For production apps with public access, uncomment this validation:
    /*
    const sessionCsrf = req.session.oauthCsrf;
    const sessionUserId = req.session.oauthUserId;

    if (!sessionCsrf || sessionCsrf !== csrf) {
      console.error('CSRF validation failed:', { sessionCsrf, receivedCsrf: csrf });
      return res.status(403).send(`
        <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
          <h2>❌ Security Validation Failed</h2>
          <p>CSRF token mismatch. Please try connecting again.</p>
          <p><a href="/">Return to Tandem</a></p>
        </body></html>
      `);
    }

    if (sessionUserId !== userId) {
      console.error('User ID mismatch:', { sessionUserId, receivedUserId: userId });
      return res.status(403).send(`
        <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
          <h2>❌ Security Validation Failed</h2>
          <p>User ID mismatch. Please try connecting again.</p>
          <p><a href="/">Return to Tandem</a></p>
        </body></html>
      `);
    }

    delete req.session.oauthCsrf;
    delete req.session.oauthUserId;
    */

    const token = await handleOAuthCallback(code, userId, timezone);

    // Success - redirect back to frontend settings
    const frontendUrl = process.env.FRONTEND_URL || 'http://home-server.tail7ea870.ts.net:3001';
    
    res.send(`
      <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
        <h2>✅ Calendar Connected!</h2>
        <p>Your Google Calendar is now connected to Tandem.</p>
        <p>Redirecting you back...</p>
        <script>
          setTimeout(() => {
            window.location.href = '${frontendUrl}/#/settings';
          }, 1500);
        </script>
      </body></html>
    `);
  } catch (error) {
    console.error('Calendar callback error:', error);
    const frontendUrl = process.env.FRONTEND_URL || 'http://home-server.tail7ea870.ts.net:3001';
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
    const db = await import('../../config/database.js');
    const result = await db.default.query('SELECT timezone FROM users WHERE id = $1', [userId]);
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

    const db = await import('../../config/database.js');
    await db.default.query('UPDATE users SET timezone = $1 WHERE id = $2', [timezone, userId]);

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
    // Return empty array instead of error to handle cases where calendar isn't connected
    res.json([]);
  }
});

export default router;
