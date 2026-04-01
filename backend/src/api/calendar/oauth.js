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

// All calendar routes require authentication
router.use(authenticateToken);

/**
 * POST /api/calendar/connect
 * Returns Google OAuth2 URL for user to authorize calendar access
 */
router.post('/connect', async (req, res) => {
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
 */
router.get('/callback', async (req, res) => {
  try {
    const { code, state } = req.query;
    const userId = parseInt(state, 10);

    if (!code) {
      return res.status(400).json({
        success: false,
        message: 'Authorization code is required',
      });
    }

    if (!userId || userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Invalid user state',
      });
    }

    const token = await handleOAuthCallback(code, userId);

    res.json({
      success: true,
      message: 'Calendar connected successfully',
      connected: true,
      connectedAt: token.created_at,
    });
  } catch (error) {
    console.error('Calendar callback error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to connect calendar',
      error: error.message,
    });
  }
});

/**
 * GET /api/calendar/status
 * Get current calendar connection status for user
 */
router.get('/status', async (req, res) => {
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
router.post('/disconnect', async (req, res) => {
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

export default router;
