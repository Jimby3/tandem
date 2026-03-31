// backend/src/middleware/validation.js

/**
 * Express middleware factory — validates that req.body contains all required fields.
 * @param {string[]} requiredFields
 * @returns {import('express').RequestHandler}
 */
export function requireFields(...requiredFields) {
  return (req, res, next) => {
    const missing = requiredFields.filter((f) => req.body[f] == null || req.body[f] === '');
    if (missing.length > 0) {
      return res.status(400).json({
        error: `Missing required fields: ${missing.join(', ')}`,
      });
    }
    next();
  };
}

/**
 * Validates a score is an integer between 1 and 100.
 */
export function validateScore(req, res, next) {
  const { score } = req.body;
  if (!Number.isInteger(score) || score < 1 || score > 100) {
    return res.status(400).json({ error: 'Score must be an integer between 1 and 100' });
  }
  next();
}

/**
 * Validates that a numeric route param is a positive integer.
 * @param {string} paramName
 */
export function validateIdParam(paramName) {
  return (req, res, next) => {
    const value = parseInt(req.params[paramName], 10);
    if (isNaN(value) || value < 1) {
      return res.status(400).json({ error: `Invalid ${paramName}` });
    }
    next();
  };
}
