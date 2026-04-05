import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  propose,
  confirm,
  decline,
  cancel,
  done,
  upcoming,
  pending,
  sentPending,
  next_,
  edit,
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

// PATCH  /schedule/:scheduleId/edit      — edit a pending proposal as proposer
router.patch('/:scheduleId/edit', edit);

// PATCH  /schedule/:scheduleId/done      — mark a confirmed schedule done
router.patch('/:scheduleId/done', done);

// GET    /schedule/upcoming              — all pending + confirmed schedules
router.get('/upcoming', upcoming);

// GET    /schedule/pending               — proposals awaiting current user's confirmation
router.get('/pending', pending);

// GET    /schedule/sent-pending          — proposals current user has sent and are still pending
router.get('/sent-pending', sentPending);

// GET    /schedule/next                  — next confirmed upcoming (countdown widget)
router.get('/next', next_);

export default router;
