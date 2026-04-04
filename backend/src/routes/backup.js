import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { exportData, restoreData } from '../controllers/backupController.js';

const router = Router();

router.use(authenticateToken);
router.get('/export', exportData);
router.post('/restore', restoreData);

export default router;
