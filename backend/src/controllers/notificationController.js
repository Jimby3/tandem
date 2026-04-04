import {
  getUnreadNotifications,
  getBatchedNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  upsertPushSubscription,
  listPushSubscriptions,
  deletePushSubscription,
} from '../services/notificationService.js';

// ── GET / ─────────────────────────────────────────────────────────────────────

export async function list(req, res, next) {
  try {
    let notifications;
    if (req.query.unread_only === 'true' || req.query.unread_only === '1') {
      notifications = await getUnreadNotifications(req.user.id);
    } else {
      notifications = await getBatchedNotifications(req.user.id);
    }
    return res.json(notifications);
  } catch (err) {
    next(err);
  }
}

// ── GET /count ────────────────────────────────────────────────────────────────

export async function count(req, res, next) {
  try {
    const unread = await getUnreadCount(req.user.id);
    return res.json({ unread });
  } catch (err) {
    next(err);
  }
}

// ── PATCH /:id/read ───────────────────────────────────────────────────────────

export async function markOne(req, res, next) {
  try {
    const notification = await markAsRead(parseInt(req.params.id, 10), req.user.id);
    return res.json(notification);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── PATCH /read-all ───────────────────────────────────────────────────────────

export async function markAll(req, res, next) {
  try {
    await markAllAsRead(req.user.id);
    return res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
}

// ── GET /subscriptions ─────────────────────────────────────────────────────────

export async function listSubscriptions(req, res, next) {
  try {
    const subscriptions = await listPushSubscriptions(req.user.id);
    return res.json(subscriptions);
  } catch (err) {
    next(err);
  }
}

// ── POST /subscriptions ────────────────────────────────────────────────────────

export async function subscribe(req, res, next) {
  try {
    const subscription = await upsertPushSubscription(req.user.id, req.body);
    return res.status(201).json(subscription);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    next(err);
  }
}

// ── DELETE /subscriptions ──────────────────────────────────────────────────────

export async function unsubscribe(req, res, next) {
  try {
    const endpoint = req.body?.endpoint;
    if (!endpoint) {
      return res.status(400).json({ error: 'endpoint is required' });
    }

    const removed = await deletePushSubscription(req.user.id, endpoint);
    if (!removed) {
      return res.status(404).json({ error: 'Subscription not found' });
    }
    return res.status(204).send();
  } catch (err) {
    next(err);
  }
}
