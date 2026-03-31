// backend/src/controllers/tinderController.js
import { broadcastToAll } from '../config/socketio.js';
import {
  createSession,
  joinSession,
  castVote,
  getSession,
  submitFinalScore,
  completeSession,
  getActiveSession,
} from '../services/tinderService.js';

export async function create(req, res, next) {
  try {
    const session = await createSession(req.user.id, req.body.filters || {});
    const io = req.app.get('io');
    broadcastToAll(io, 'tinderSessionCreated', session);
    return res.status(201).json(session);
  } catch (err) {
    next(err);
  }
}

export async function join(req, res, next) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const session = await joinSession(sessionId, req.user.id);
    const io = req.app.get('io');
    broadcastToAll(io, 'tinderSessionJoined', session);
    return res.json(session);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function vote(req, res, next) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const { activityId, vote: userVote } = req.body;
    const result = await castVote(sessionId, activityId, req.user.id, userVote);
    const io = req.app.get('io');
    broadcastToAll(io, 'tinderVoteCast', { sessionId, ...result });
    return res.json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function get(req, res, next) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const session = await getSession(sessionId);
    return res.json(session);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function scoreFinal(req, res, next) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const { activityId, score } = req.body;
    const result = await submitFinalScore(sessionId, activityId, score);
    const io = req.app.get('io');
    broadcastToAll(io, 'tinderFinalScore', { sessionId, result });
    return res.json(result);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function complete(req, res, next) {
  try {
    const sessionId = parseInt(req.params.sessionId, 10);
    const session = await completeSession(sessionId);
    const io = req.app.get('io');
    broadcastToAll(io, 'tinderSessionComplete', session);
    return res.json(session);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function active(req, res, next) {
  try {
    const session = await getActiveSession();
    if (!session) return res.status(404).json({ error: 'No active session' });
    return res.json(session);
  } catch (err) {
    next(err);
  }
}
