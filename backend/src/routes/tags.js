import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { list, create, remove } from '../controllers/tagController.js';

const router = Router();

router.use(authenticateToken);

// GET    /tags     — list all tags (predefined first, then custom, alpha)
router.get('/', list);

// POST   /tags     — create a custom tag
router.post('/', create);

// DELETE /tags/:id — delete a custom tag
router.delete('/:id', remove);

export default router;
