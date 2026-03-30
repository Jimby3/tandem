import { Router } from 'express';
import { authenticateToken } from '../middleware/auth.js';
import pool from '../config/database.js';

const router = Router();

router.use(authenticateToken);

// POST /suggestions — create a suggestion
router.post('/', async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text || !String(text).trim()) {
      return res.status(400).json({ error: 'text is required' });
    }
    const result = await pool.query(
      'INSERT INTO suggestions (user_id, text) VALUES ($1, $2) RETURNING *',
      [req.user.id, text.trim()]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err) {
    next(err);
  }
});

// GET /suggestions — list all suggestions
router.get('/', async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT * FROM suggestions ORDER BY created_at DESC'
    );
    return res.json(result.rows);
  } catch (err) {
    next(err);
  }
});

export default router;
