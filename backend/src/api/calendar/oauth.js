// backend/src/api/calendar/oauth.js
import { Router } from 'express';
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
    const authUrl = getAuthUrl(userId);
    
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
 * Query params: code, state (userId)
 * Note: This endpoint is public (no auth) because Google redirects here
 */
router.get('/callback', async (req, res) => {
  try {
    const { code, state, timezone } = req.query;
    const userId = parseInt(state, 10);

    if (!code) {
      return res.status(400).send(`
        <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
          <h2>❌ Authorization Failed</h2>
          <p>Missing authorization code from Google</p>
          <p><a href="/">Return to Tandem</a></p>
        </body></html>
      `);
    }

    if (!userId) {
      return res.status(400).send(`
        <html><body style="font-family: sans-serif; padding: 40px; text-align: center;">
          <h2>❌ Invalid State</h2>
          <p>User ID missing from OAuth state</p>
          <p><a href="/">Return to Tandem</a></p>
        </body></html>
      `);
    }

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

    res.json({
      success: true,
      connected: true,
      connectedAt: token.created_at,
      provider: token.provider,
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
