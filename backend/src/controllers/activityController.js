import { broadcastToAll } from '../config/socketio.js';
import {
  createActivity,
  getActivityWithTags,
  getAllActivities,
  updateActivity,
  deleteActivity,
  archiveActivity,
  unarchiveActivity,
  getCompletionLog,
} from '../services/activityService.js';

// ── POST / ────────────────────────────────────────────────────────────────────

export async function create(req, res, next) {
  try {
    const activity = await createActivity(req.body, req.user.id);

    const io = req.app.get('io');
    broadcastToAll(io, 'activityCreated', activity);

    return res.status(201).json(activity);
  } catch (err) {
    next(err);
  }
}

// ── GET / ─────────────────────────────────────────────────────────────────────

export async function list(req, res, next) {
  try {
    const { status, location_type, effort_level, max_distance, tags } = req.query;

    const filters = {};
    if (status)        filters.status        = status;
    if (location_type) filters.location_type = location_type;
    if (effort_level)  filters.effort_level  = effort_level;
    if (max_distance != null && max_distance !== '') {
      filters.max_distance = parseFloat(max_distance);
    }
    if (tags) {
      // Accept comma-separated string or repeated query params (array).
      filters.tags = Array.isArray(tags)
        ? tags
        : tags.split(',').map((t) => t.trim()).filter(Boolean);
    }

    const activities = await getAllActivities(req.user.id, filters);
    return res.json(activities);
  } catch (err) {
    next(err);
  }
}

// ── GET /:id ──────────────────────────────────────────────────────────────────

export async function getOne(req, res, next) {
  try {
    const activity = await getActivityWithTags(parseInt(req.params.id, 10));
    if (!activity) {
      return res.status(404).json({ error: 'Activity not found' });
    }

    // Enforce visibility: only show private activities to their creator.
    if (activity.privacy === 'Private' && activity.created_by_user_id !== req.user.id) {
      return res.status(404).json({ error: 'Activity not found' });
    }

    return res.json(activity);
  } catch (err) {
    next(err);
  }
}

// ── PUT /:id ──────────────────────────────────────────────────────────────────

export async function update(req, res, next) {
  try {
    const activity = await updateActivity(
      parseInt(req.params.id, 10),
      req.body,
      req.user.id
    );

    const io = req.app.get('io');
    broadcastToAll(io, 'activityUpdated', activity);

    return res.json(activity);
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
    const activityId = parseInt(req.params.id, 10);
    await deleteActivity(activityId, req.user.id);

    const io = req.app.get('io');
    broadcastToAll(io, 'activityDeleted', { id: activityId });

    return res.status(204).send();
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── PATCH /:id/archive ────────────────────────────────────────────────────────

export async function archive(req, res, next) {
  try {
    const activity = await archiveActivity(parseInt(req.params.id, 10), req.user.id);

    const io = req.app.get('io');
    broadcastToAll(io, 'activityArchived', activity);

    return res.json(activity);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── PATCH /:id/unarchive ──────────────────────────────────────────────────────

export async function unarchive(req, res, next) {
  try {
    const activity = await unarchiveActivity(parseInt(req.params.id, 10), req.user.id);

    const io = req.app.get('io');
    broadcastToAll(io, 'activityUpdated', activity);

    return res.json(activity);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── GET /:id/completions ──────────────────────────────────────────────────────

export async function completions(req, res, next) {
  try {
    const activityId = parseInt(req.params.id, 10);

    // Verify the activity exists and is visible.
    const activity = await getActivityWithTags(activityId);
    if (!activity) {
      return res.status(404).json({ error: 'Activity not found' });
    }
    if (activity.privacy === 'Private' && activity.created_by_user_id !== req.user.id) {
      return res.status(404).json({ error: 'Activity not found' });
    }

    const log = await getCompletionLog(activityId);
    return res.json(log);
  } catch (err) {
    next(err);
  }
}
