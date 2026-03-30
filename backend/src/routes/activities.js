import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  create,
  list,
  getOne,
  update,
  remove,
  archive,
  unarchive,
  completions,
} from '../controllers/activityController.js';

const router = Router();

// All activity routes require authentication.
router.use(authenticateToken);

// POST   /activities          — create a new activity
router.post('/', create);

// GET    /activities          — list with optional filters
router.get('/', list);

// GET    /activities/:id      — get a single activity
router.get('/:id', getOne);

// PUT    /activities/:id      — update an activity
router.put('/:id', update);

// DELETE /activities/:id      — delete an activity
router.delete('/:id', remove);

// PATCH  /activities/:id/archive   — archive
router.patch('/:id/archive', archive);

// PATCH  /activities/:id/unarchive — unarchive
router.patch('/:id/unarchive', unarchive);

// GET    /activities/:id/completions — completion log
router.get('/:id/completions', completions);

export default router;
