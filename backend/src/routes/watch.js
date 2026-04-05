// backend/src/routes/watch.js
import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { library } from '../controllers/watchController.js';

const router = Router();
router.use(authenticateToken);
router.get('/library', library);
export default router;
