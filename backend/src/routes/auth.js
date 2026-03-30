import { Router } from 'express';
import { register, login, verifyToken } from '../controllers/authController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = Router();

// POST /auth/register — create a new account
router.post('/register', register);

// POST /auth/login — authenticate and receive a JWT
router.post('/login', login);

// GET /auth/verify — confirm a token is still valid
router.get('/verify', authenticateToken, verifyToken);

export default router;
