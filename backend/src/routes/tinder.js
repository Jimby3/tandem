// backend/src/routes/tinder.js
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { create, join, vote, get, scoreFinal, complete, active, cancel, doneSwiping, tournamentStart, tournamentVote } from '../controllers/tinderController.js';

const router = Router();
router.use(authenticateToken);

router.post('/', create);                        // Create session
router.get('/active', active);                    // Get active/waiting session
router.get('/:sessionId', get);                   // Get session state
router.patch('/:sessionId/join', join);           // Join session
router.post('/:sessionId/vote', vote);            // Cast vote
router.post('/:sessionId/score', scoreFinal);     // Final score
router.post('/:sessionId/complete', complete);    // Complete session
router.patch('/:sessionId/cancel', cancel);       // Cancel session
router.patch('/:sessionId/done', doneSwiping);    // Mark done swiping
router.post('/:sessionId/tournament/start', tournamentStart); // Start tournament
router.post('/:sessionId/tournament/vote', tournamentVote);   // Vote in matchup

export default router;
