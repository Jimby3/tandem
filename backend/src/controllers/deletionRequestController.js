import { broadcastToAll } from '../config/socketio.js';
import {
  createDeletionRequest,
  getPendingForOwner,
  getSentPendingByRequester,
  approveDeletionRequest,
  rejectDeletionRequest,
  cancelDeletionRequest,
} from '../services/deletionRequestService.js';

export async function create(req, res, next) {
  try {
    const activityId = parseInt(req.params.activityId, 10);
    const { reason } = req.body;
    const request = await createDeletionRequest(activityId, req.user.id, reason);
    const io = req.app.get('io');
    broadcastToAll(io, 'deletionRequested', request);
    return res.status(201).json(request);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function pending(req, res, next) {
  try {
    const requests = await getPendingForOwner(req.user.id);
    return res.json(requests);
  } catch (err) {
    next(err);
  }
}

export async function sentPending(req, res, next) {
  try {
    const requests = await getSentPendingByRequester(req.user.id);
    return res.json(requests);
  } catch (err) {
    next(err);
  }
}

export async function approve(req, res, next) {
  try {
    const requestId = parseInt(req.params.requestId, 10);
    await approveDeletionRequest(requestId, req.user.id);
    const io = req.app.get('io');
    broadcastToAll(io, 'deletionApproved', { requestId });
    return res.status(204).send();
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function reject(req, res, next) {
  try {
    const requestId = parseInt(req.params.requestId, 10);
    const request = await rejectDeletionRequest(requestId, req.user.id);
    const io = req.app.get('io');
    broadcastToAll(io, 'deletionRejected', request);
    return res.json(request);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}

export async function cancel(req, res, next) {
  try {
    const requestId = parseInt(req.params.requestId, 10);
    const request = await cancelDeletionRequest(requestId, req.user.id);
    const io = req.app.get('io');
    broadcastToAll(io, 'deletionCancelled', request);
    return res.json(request);
  } catch (err) {
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    next(err);
  }
}
