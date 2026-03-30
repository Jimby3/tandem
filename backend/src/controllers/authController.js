import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/database.js';
import { config } from '../config/env.js';

const SALT_ROUNDS = 10;
const MIN_PIN_LENGTH = 4;

/** Generate a signed JWT for the given user row. */
function signToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}

/**
 * POST /auth/register
 * Body: { username, pin }
 * Returns: { token, user: { id, username } }
 */
export async function register(req, res, next) {
  try {
    const { username, pin } = req.body;

    if (!username || typeof username !== 'string' || username.trim() === '') {
      return res.status(400).json({ error: 'Username is required' });
    }

    if (!pin || String(pin).length < MIN_PIN_LENGTH) {
      return res.status(400).json({ error: `PIN must be at least ${MIN_PIN_LENGTH} digits` });
    }

    const pinHash = await bcrypt.hash(String(pin), SALT_ROUNDS);

    const result = await pool.query(
      'INSERT INTO users (username, pin_hash) VALUES ($1, $2) RETURNING id, username, created_at',
      [username.trim(), pinHash]
    );

    const user = result.rows[0];
    const token = signToken(user);

    return res.status(201).json({ token, user: { id: user.id, username: user.username } });
  } catch (err) {
    // PostgreSQL unique-violation error code
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Username already taken' });
    }
    next(err);
  }
}

/**
 * POST /auth/login
 * Body: { username, pin }
 * Returns: { token, user: { id, username } }
 */
export async function login(req, res, next) {
  try {
    const { username, pin } = req.body;

    if (!username || !pin) {
      return res.status(400).json({ error: 'Username and PIN are required' });
    }

    const result = await pool.query(
      'SELECT id, username, pin_hash FROM users WHERE username = $1',
      [username.trim()]
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid username or PIN' });
    }

    const valid = await bcrypt.compare(String(pin), user.pin_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid username or PIN' });
    }

    const token = signToken(user);

    return res.json({ token, user: { id: user.id, username: user.username } });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /auth/verify  (requires authenticateToken middleware)
 * Returns: { user: { id, username } }
 */
export async function verifyToken(req, res, next) {
  try {
    // req.user is set by authenticateToken middleware
    const { id, username } = req.user;
    return res.json({ user: { id, username } });
  } catch (err) {
    next(err);
  }
}
