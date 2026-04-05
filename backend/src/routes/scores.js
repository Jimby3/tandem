import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  postScore,
  getScores,
  getReadyActivities,
  getSentPendingActivitiesController,
} from '../controllers/scoreController.js';

const router = Router();

// All scoring routes require a valid JWT
router.use(authenticateToken);

// POST /scores/activity/:activityId  — submit (or update) a score for an activity
router.post('/activity/:activityId', postScore);

// GET  /scores/activity/:activityId  — retrieve scores for an activity
router.get('/activity/:activityId', getScores);

// GET  /scores/ready                 — list activities awaiting the current user's score
router.get('/ready', getReadyActivities);

// GET  /scores/sent-pending          — list activities waiting for partner to score
router.get('/sent-pending', getSentPendingActivitiesController);

export default router;
