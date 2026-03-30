import { getAllTags, createTag, deleteTag } from '../services/tagService.js';

// ── GET / ─────────────────────────────────────────────────────────────────────

export async function list(req, res, next) {
  try {
    const tags = await getAllTags();
    return res.json(tags);
  } catch (err) {
    next(err);
  }
}

// ── POST / ────────────────────────────────────────────────────────────────────

export async function create(req, res, next) {
  try {
    const { name } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'name is required' });
    }
    const tag = await createTag(name);
    return res.status(201).json(tag);
  } catch (err) {
    next(err);
  }
}

// ── DELETE /:id ───────────────────────────────────────────────────────────────

export async function remove(req, res, next) {
  try {
    await deleteTag(parseInt(req.params.id, 10));
    return res.status(204).send();
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}
