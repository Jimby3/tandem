import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

/**
 * Express middleware — verifies a Bearer JWT in the Authorization header.
 * On success it attaches the decoded payload to req.user and calls next().
 * On failure it returns 401 (missing token) or 403 (invalid / expired token).
 */
export function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7)
    : null;

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, config.jwt.secret);
    req.user = decoded;
    next();
  } catch {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

/**
 * Catch-all Express error handler.
 * Must be registered AFTER all routes (app.use(errorHandler)).
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  console.error('[errorHandler]', err);

  const status = err.status || err.statusCode || 500;
  const message = err.message || 'An unexpected error occurred';

  res.status(status).json({ error: message });
}
