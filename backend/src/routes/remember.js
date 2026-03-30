import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  create,
  list,
  update,
  remove,
  categories,
} from '../controllers/rememberController.js';

const router = Router();

router.use(authenticateToken);

// GET  /remember/categories  — list distinct categories (must be before /:id)
router.get('/categories', categories);

// POST /remember             — create entry
router.post('/', create);

// GET  /remember             — list entries (query: category, privacy, search)
router.get('/', list);

// PUT  /remember/:id         — update entry
router.put('/:id', update);

// DELETE /remember/:id       — delete entry
router.delete('/:id', remove);

export default router;
