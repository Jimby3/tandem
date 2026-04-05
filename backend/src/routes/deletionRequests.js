import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { create, pending, sentPending, approve, reject, cancel } from '../controllers/deletionRequestController.js';

const router = Router();
router.use(authenticateToken);

// POST   /deletion-requests/activity/:activityId  — non-owner requests deletion
router.post('/activity/:activityId', create);

// GET    /deletion-requests/pending               — owner sees requests on their activities
router.get('/pending', pending);

// GET    /deletion-requests/sent-pending          — requester sees their outgoing pending requests
router.get('/sent-pending', sentPending);

// PATCH  /deletion-requests/:requestId/approve    — owner approves (deletes activity)
router.patch('/:requestId/approve', approve);

// PATCH  /deletion-requests/:requestId/reject     — owner rejects
router.patch('/:requestId/reject', reject);

// PATCH  /deletion-requests/:requestId/cancel     — requester cancels own pending request
router.patch('/:requestId/cancel', cancel);

export default router;
