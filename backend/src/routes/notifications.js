import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { list, count, markOne, markAll } from '../controllers/notificationController.js';

const router = Router();

router.use(authenticateToken);

// GET   /notifications         — list notifications (query: unread_only)
router.get('/', list);

// GET   /notifications/count   — get unread count
router.get('/count', count);

// PATCH /notifications/read-all — mark all as read (must be before /:id/read)
router.patch('/read-all', markAll);

// PATCH /notifications/:id/read — mark one as read
router.patch('/:id/read', markOne);

export default router;
