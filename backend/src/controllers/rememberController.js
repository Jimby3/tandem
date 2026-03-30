import { broadcastToAll } from '../config/socketio.js';
import {
  createEntry,
  getEntries,
  updateEntry,
  deleteEntry,
  getCategories,
} from '../services/rememberService.js';

// ── POST / ────────────────────────────────────────────────────────────────────

export async function create(req, res, next) {
  try {
    const entry = await createEntry(req.user.id, req.body);

    const io = req.app.get('io');
    broadcastToAll(io, 'rememberEntryCreated', entry);

    return res.status(201).json(entry);
  } catch (err) {
    next(err);
  }
}

// ── GET / ─────────────────────────────────────────────────────────────────────

export async function list(req, res, next) {
  try {
    const { category, privacy, search } = req.query;
    const filters = {};
    if (category) filters.category = category;
    if (privacy)  filters.privacy  = privacy;
    if (search)   filters.search   = search;

    const entries = await getEntries(req.user.id, filters);
    return res.json(entries);
  } catch (err) {
    next(err);
  }
}

// ── PUT /:id ──────────────────────────────────────────────────────────────────

export async function update(req, res, next) {
  try {
    const entry = await updateEntry(parseInt(req.params.id, 10), req.body, req.user.id);

    const io = req.app.get('io');
    broadcastToAll(io, 'rememberEntryUpdated', entry);

    return res.json(entry);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── DELETE /:id ───────────────────────────────────────────────────────────────

export async function remove(req, res, next) {
  try {
    const entryId = parseInt(req.params.id, 10);
    await deleteEntry(entryId, req.user.id);

    const io = req.app.get('io');
    broadcastToAll(io, 'rememberEntryDeleted', { id: entryId });

    return res.status(204).send();
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── GET /categories ───────────────────────────────────────────────────────────

export async function categories(req, res, next) {
  try {
    const cats = await getCategories(req.user.id);
    return res.json(cats);
  } catch (err) {
    next(err);
  }
}
