import { broadcastToAll } from '../config/socketio.js';
import {
  proposeSchedule,
  confirmSchedule,
  declineSchedule,
  cancelSchedule,
  markScheduleDone,
  getScheduledActivities,
  getPendingConfirmations,
  getSentPendingProposals,
  getNextUpcoming,
  editPendingProposal,
} from '../services/scheduleService.js';

// ── POST / ────────────────────────────────────────────────────────────────────

export async function propose(req, res, next) {
  try {
    const { activityId, proposed_time } = req.body;
    const { schedule, conflicts } = await proposeSchedule(activityId, proposed_time, req.user.id);

    const io = req.app.get('io');
    broadcastToAll(io, 'scheduleProposed', schedule);

    return res.status(201).json({ schedule, conflicts });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── PATCH /:scheduleId/confirm ────────────────────────────────────────────────

export async function confirm(req, res, next) {
  try {
    const scheduleId = parseInt(req.params.scheduleId, 10);
    const schedule = await confirmSchedule(scheduleId, req.user.id);

    const io = req.app.get('io');
    broadcastToAll(io, 'scheduleConfirmed', schedule);

    return res.json(schedule);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── PATCH /:scheduleId/decline ────────────────────────────────────────────────

export async function decline(req, res, next) {
  try {
    const scheduleId = parseInt(req.params.scheduleId, 10);
    const schedule = await declineSchedule(scheduleId, req.user.id);

    const io = req.app.get('io');
    broadcastToAll(io, 'scheduleDeclined', schedule);

    return res.json(schedule);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── PATCH /:scheduleId/cancel ─────────────────────────────────────────────────

export async function cancel(req, res, next) {
  try {
    const scheduleId = parseInt(req.params.scheduleId, 10);
    const schedule = await cancelSchedule(scheduleId, req.user.id);

    const io = req.app.get('io');
    broadcastToAll(io, 'scheduleCancelled', schedule);

    return res.json(schedule);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── PATCH /:scheduleId/done ───────────────────────────────────────────────────

export async function done(req, res, next) {
  try {
    const scheduleId = parseInt(req.params.scheduleId, 10);
    const result = await markScheduleDone(scheduleId, req.user.id);

    const io = req.app.get('io');
    broadcastToAll(io, 'scheduleDone', {
      scheduleId: result.schedule.id,
      activityId: result.activity.id,
      scheduleStatus: result.schedule.status,
      activityStatus: result.activity.status,
      source: 'manual',
    });

    return res.json({
      schedule: result.schedule,
      activity: result.activity,
      completed: result.completed,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── GET /upcoming ─────────────────────────────────────────────────────────────

export async function upcoming(req, res, next) {
  try {
    const schedules = await getScheduledActivities(req.user.id);
    return res.json(schedules);
  } catch (err) {
    next(err);
  }
}

// ── GET /pending ──────────────────────────────────────────────────────────────

export async function pending(req, res, next) {
  try {
    const schedules = await getPendingConfirmations(req.user.id);
    return res.json(schedules);
  } catch (err) {
    next(err);
  }
}

// ── GET /sent-pending ──────────────────────────────────────────────────────────

export async function sentPending(req, res, next) {
  try {
    const schedules = await getSentPendingProposals(req.user.id);
    return res.json(schedules);
  } catch (err) {
    next(err);
  }
}

// ── GET /next ─────────────────────────────────────────────────────────────────

export async function next_(req, res, next) {
  try {
    const schedule = await getNextUpcoming(req.user.id);
    if (!schedule) {
      return res.status(404).json({ error: 'No upcoming confirmed activities' });
    }
    return res.json(schedule);
  } catch (err) {
    next(err);
  }
}

// ── PATCH /:scheduleId/edit ───────────────────────────────────────────────────

export async function edit(req, res, next) {
  try {
    const scheduleId = parseInt(req.params.scheduleId, 10);
    const { proposed_time } = req.body;
    const { schedule, conflicts } = await editPendingProposal(scheduleId, req.user.id, proposed_time);

    const io = req.app.get('io');
    broadcastToAll(io, 'scheduleProposed', schedule);

    return res.json({ schedule, conflicts });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}
