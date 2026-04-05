import http from 'http';
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import session from 'express-session';

import { config } from './config/env.js';
import { initSocketIO } from './config/socketio.js';
import { autoCompleteSchedules, expireOldProposals } from './services/scheduleService.js';
import { runDailyDigest } from './services/digestService.js';
import { startAutomaticBackupScheduler } from './services/automaticBackupService.js';
import authRouter from './routes/auth.js';
import activitiesRouter from './routes/activities.js';
import scoresRouter from './routes/scores.js';
import scheduleRouter from './routes/schedule.js';
import rememberRouter from './routes/remember.js';
import tagsRouter from './routes/tags.js';
import notificationsRouter from './routes/notifications.js';
import suggestionsRouter from './routes/suggestions.js';
import tinderRouter from './routes/tinder.js';
import watchRouter from './routes/watch.js';
import deletionRequestsRouter from './routes/deletionRequests.js';
import backupRouter from './routes/backup.js';
import calendarOAuthRouter from './api/calendar/oauth.js';
import { errorHandler } from './middleware/auth.js';

// ── Express app ──────────────────────────────────────────────────────────────

const app = express();

app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Session middleware for OAuth CSRF protection
app.use(session({
  secret: process.env.SESSION_SECRET || 'tandem-session-secret-change-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    httpOnly: true,
    maxAge: 3600000 // 1 hour
  }
}));

// ── HTTP server + Socket.io ──────────────────────────────────────────────────

const server = http.createServer(app);
const { io, userSockets } = initSocketIO(server);

// Make io and userSockets available to request handlers via req.app.get(...)
app.set('io', io);
app.set('userSockets', userSockets);

// ── Request logging ─────────────────────────────────────────────────────────

app.use((req, _res, next) => {
  console.log(`[req] ${req.method} ${req.url}`);
  next();
});

// ── Routes ───────────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/auth', authRouter);
app.use('/activities', activitiesRouter);
app.use('/scores', scoresRouter);
app.use('/schedule', scheduleRouter);
app.use('/remember', rememberRouter);
app.use('/tags', tagsRouter);
app.use('/notifications', notificationsRouter);
app.use('/suggestions', suggestionsRouter);
app.use('/tinder', tinderRouter);
app.use('/watch', watchRouter);
app.use('/deletion-requests', deletionRequestsRouter);
app.use('/backup', backupRouter);
app.use('/api/calendar', calendarOAuthRouter);

// ── Error handler (must be last) ─────────────────────────────────────────────

app.use(errorHandler);

// ── Start server ─────────────────────────────────────────────────────────────

const PORT = config.port;

server.listen(PORT, () => {
  console.log(`[app] Tandem API listening on port ${PORT} (${config.nodeEnv})`);
  startAutomaticBackupScheduler();
});

// ── Auto-complete cron (runs every 60 seconds) ────────────────────────────────

setInterval(async () => {
  try {
    const { count, completed } = await autoCompleteSchedules();
    if (count > 0) {
      console.log(`[cron] Auto-completed ${count} schedules`);
      for (const payload of completed) {
        io.emit('scheduleAutoCompleted', payload);
      }
      io.emit('schedulesAutoCompleted', { count });
    }
  } catch (err) {
    console.error('[cron] Auto-complete error:', err.message);
  }
}, 60000);

// ── Expire pending proposals cron (runs every 60 seconds) ─────────────────────

setInterval(async () => {
  try {
    const count = await expireOldProposals();
    if (count > 0) {
      console.log(`[cron] Expired ${count} pending proposals`);
      io.emit('proposalsExpired', { count });
    }
  } catch (err) {
    console.error('[cron] Proposal expiration error:', err.message);
  }
}, 60000);

// ── Daily digest cron (checks every 60 seconds) ────────────────────────────────

setInterval(async () => {
  try {
    const { count } = await runDailyDigest();
    if (count > 0) {
      console.log(`[cron] Sent ${count} daily digests`);
      io.emit('dailyDigestSent', { count });
    }
  } catch (err) {
    console.error('[cron] Daily digest error:', err.message);
  }
}, 60000);

// Export app for testing (supertest can import this without starting the server
// a second time because listen() is called synchronously above and supertest
// uses the already-listening server via the http.Server reference).
export { app, server };
export default app;
