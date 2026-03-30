import http from 'http';
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';

import { config } from './config/env.js';
import { initSocketIO } from './config/socketio.js';
import authRouter from './routes/auth.js';
import activitiesRouter from './routes/activities.js';
import scoresRouter from './routes/scores.js';
import scheduleRouter from './routes/schedule.js';
import rememberRouter from './routes/remember.js';
import tagsRouter from './routes/tags.js';
import notificationsRouter from './routes/notifications.js';
import suggestionsRouter from './routes/suggestions.js';
import { errorHandler } from './middleware/auth.js';

// ── Express app ──────────────────────────────────────────────────────────────

const app = express();

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// ── HTTP server + Socket.io ──────────────────────────────────────────────────

const server = http.createServer(app);
const { io, userSockets } = initSocketIO(server);

// Make io and userSockets available to request handlers via req.app.get(...)
app.set('io', io);
app.set('userSockets', userSockets);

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

// ── Error handler (must be last) ─────────────────────────────────────────────

app.use(errorHandler);

// ── Start server ─────────────────────────────────────────────────────────────

const PORT = config.port;

server.listen(PORT, () => {
  console.log(`[app] Tandem API listening on port ${PORT} (${config.nodeEnv})`);
});

// Export app for testing (supertest can import this without starting the server
// a second time because listen() is called synchronously above and supertest
// uses the already-listening server via the http.Server reference).
export { app, server };
export default app;
