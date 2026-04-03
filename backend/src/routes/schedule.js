import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  propose,
  confirm,
  decline,
  cancel,
  upcoming,
  pending,
  next_,
} from '../controllers/scheduleController.js';

const router = Router();

// All schedule routes require authentication.
router.use(authenticateToken);

// POST   /schedule                       — propose a schedule
router.post('/', propose);

// PATCH  /schedule/:scheduleId/confirm   — confirm a proposal
router.patch('/:scheduleId/confirm', confirm);

// PATCH  /schedule/:scheduleId/decline   — decline a proposal
router.patch('/:scheduleId/decline', decline);

// PATCH  /schedule/:scheduleId/cancel    — cancel a schedule
router.patch('/:scheduleId/cancel', cancel);

// GET    /schedule/upcoming              — all pending + confirmed schedules
router.get('/upcoming', upcoming);

// GET    /schedule/pending               — proposals awaiting current user's confirmation
router.get('/pending', pending);

// GET    /schedule/next                  — next confirmed upcoming (countdown widget)
router.get('/next', next_);

export default router;
