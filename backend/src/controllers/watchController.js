// backend/src/controllers/watchController.js
import { getLibraryMeta } from '../services/plexService.js';
import { config } from '../config/env.js';

export async function library(req, res, next) {
  try {
    if (!config.plex.url || !config.plex.token) {
      return res.status(503).json({ error: 'Plex is not configured on this server' });
    }
    const meta = await getLibraryMeta();
    return res.json(meta);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}
