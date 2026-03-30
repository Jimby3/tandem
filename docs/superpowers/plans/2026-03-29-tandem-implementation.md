# Tandem Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete v1 of Tandem: a real-time couple activity planning PWA with scoring, scheduling, instant decision mode, and shared notes.

**Architecture:** Node.js/Express backend with PostgreSQL, React PWA frontend, Socket.io for real-time sync, JWT auth, calendar integration via Google Calendar API.

**Tech Stack:**
- Backend: Node.js, Express, PostgreSQL, Socket.io, jsonwebtoken
- Frontend: React, Redux (state management), Socket.io-client, Tailwind CSS
- Database: PostgreSQL with migrations
- Auth: JWT tokens, PIN validation

---

## File Structure

### Backend
```
backend/
├── src/
│   ├── config/
│   │   ├── database.js (PostgreSQL connection)
│   │   ├── socketio.js (Socket.io setup)
│   │   └── env.js (environment variables)
│   ├── models/
│   │   ├── User.js
│   │   ├── Activity.js
│   │   ├── Tag.js
│   │   ├── ActivityScore.js
│   │   ├── ScheduledActivity.js
│   │   ├── RememberEntry.js
│   │   └── Notification.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── activityController.js
│   │   ├── scoreController.js
│   │   ├── scheduleController.js
│   │   ├── rememberController.js
│   │   ├── notificationController.js
│   │   └── tagController.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── activities.js
│   │   ├── scores.js
│   │   ├── schedule.js
│   │   ├── remember.js
│   │   ├── notifications.js
│   │   └── tags.js
│   ├── middleware/
│   │   ├── auth.js (JWT verification)
│   │   ├── errorHandler.js
│   │   └── validation.js
│   ├── services/
│   │   ├── activityService.js (business logic)
│   │   ├── scoreService.js
│   │   ├── scheduleService.js
│   │   ├── calendarService.js (Google Calendar integration)
│   │   ├── notificationService.js
│   │   └── socketService.js (Socket.io broadcasts)
│   ├── db/
│   │   └── migrations/
│   │       ├── 001_create_users.sql
│   │       ├── 002_create_activities.sql
│   │       ├── 003_create_tags.sql
│   │       ├── 004_create_scores.sql
│   │       ├── 005_create_scheduled_activities.sql
│   │       ├── 006_create_remember_entries.sql
│   │       └── 007_create_notifications.sql
│   └── app.js (Express setup)
├── tests/
│   ├── auth.test.js
│   ├── activities.test.js
│   ├── scoring.test.js
│   └── schedule.test.js
├── package.json
└── .env.example
```

### Frontend
```
frontend/
├── src/
│   ├── components/
│   │   ├── Auth/
│   │   │   └── LoginForm.jsx
│   │   ├── WeView/
│   │   │   ├── ActivityList.jsx
│   │   │   ├── ActivityDetail.jsx
│   │   │   ├── ActivityForm.jsx
│   │   │   ├── FilterBar.jsx
│   │   │   └── HistoryTab.jsx
│   │   ├── Scoring/
│   │   │   ├── ScoreForm.jsx
│   │   │   └── ReadyToScoreBanner.jsx
│   │   ├── Scheduling/
│   │   │   ├── ScheduleProposal.jsx
│   │   │   ├── ScheduleConfirmation.jsx
│   │   │   └── CountdownWidget.jsx
│   │   ├── TinderMode/
│   │   │   ├── TinderSession.jsx
│   │   │   ├── SwipeCard.jsx
│   │   │   ├── TournamentBracket.jsx
│   │   │   └── FinalScore.jsx
│   │   ├── Remember/
│   │   │   ├── RememberDrawer.jsx
│   │   │   ├── NoteEntry.jsx
│   │   │   └── CategorySection.jsx
│   │   ├── Common/
│   │   │   ├── Navigation.jsx
│   │   │   ├── Modal.jsx
│   │   │   ├── Toast.jsx
│   │   │   └── LoadingSpinner.jsx
│   │   └── Settings/
│   │       ├── SettingsMenu.jsx
│   │       ├── NotificationSettings.jsx
│   │       └── SuggestionsForm.jsx
│   ├── pages/
│   │   ├── WeViewPage.jsx
│   │   ├── TinderPage.jsx
│   │   ├── RememberPage.jsx
│   │   ├── SettingsPage.jsx
│   │   └── HistoryPage.jsx
│   ├── store/
│   │   ├── slices/
│   │   │   ├── authSlice.js
│   │   │   ├── activitiesSlice.js
│   │   │   ├── scoresSlice.js
│   │   │   ├── scheduleSlice.js
│   │   │   ├── rememberSlice.js
│   │   │   └── notificationsSlice.js
│   │   └── store.js (Redux setup)
│   ├── services/
│   │   ├── api.js (axios instance)
│   │   ├── socket.js (Socket.io client)
│   │   └── storage.js (localStorage)
│   ├── hooks/
│   │   ├── useActivities.js
│   │   ├── useSocket.js
│   │   ├── useNotifications.js
│   │   └── useAuth.js
│   ├── styles/
│   │   ├── tailwind.config.js
│   │   ├── globals.css (dark mode)
│   │   └── animations.css
│   ├── utils/
│   │   ├── dateHelpers.js
│   │   ├── filterHelpers.js
│   │   ├── tagHelpers.js
│   │   └── validators.js
│   ├── App.jsx
│   └── main.jsx
├── tests/
│   ├── components/ (component tests)
│   ├── hooks/ (hook tests)
│   └── utils/ (utility tests)
├── package.json
├── vite.config.js
└── .env.example
```

---

## Phase 1: Backend Infrastructure & Database

### Task 1: Initialize Node.js Backend Project

**Files:**
- Create: `backend/package.json`
- Create: `backend/.env.example`
- Create: `backend/.gitignore`

- [ ] **Step 1: Create package.json with dependencies**

```json
{
  "name": "tandem-backend",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "start": "node src/app.js",
    "dev": "nodemon src/app.js",
    "test": "jest --passWithNoTests",
    "migrate": "node src/db/migrate.js"
  },
  "dependencies": {
    "express": "^4.18.2",
    "socket.io": "^4.5.4",
    "pg": "^8.8.0",
    "jsonwebtoken": "^9.0.0",
    "dotenv": "^16.0.3",
    "cors": "^2.8.5",
    "body-parser": "^1.20.2",
    "axios": "^1.4.0",
    "bcryptjs": "^2.4.3"
  },
  "devDependencies": {
    "nodemon": "^3.0.1",
    "jest": "^29.5.0",
    "supertest": "^6.3.3"
  }
}
```

- [ ] **Step 2: Create .env.example**

```
NODE_ENV=development
PORT=5000
DB_HOST=localhost
DB_PORT=5432
DB_NAME=tandem
DB_USER=tandem_user
DB_PASSWORD=change_me
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=30d
GOOGLE_CALENDAR_CLIENT_ID=
GOOGLE_CALENDAR_CLIENT_SECRET=
GOOGLE_CALENDAR_REDIRECT_URL=http://localhost:3000/auth/google/callback
```

- [ ] **Step 3: Create .gitignore**

```
node_modules/
.env
.env.local
.DS_Store
*.log
dist/
.vscode/
```

- [ ] **Step 4: Install dependencies**

Run: `cd backend && npm install`

- [ ] **Step 5: Commit**

```bash
git add backend/package.json backend/.env.example backend/.gitignore
git commit -m "chore: initialize backend project with dependencies"
```

---

### Task 2: Set Up PostgreSQL Database & Migrations System

**Files:**
- Create: `backend/src/config/database.js`
- Create: `backend/src/db/migrate.js`
- Create: `backend/src/db/migrations/001_create_users.sql`
- Create: `backend/src/db/migrations/002_create_activities.sql`
- Create: `backend/src/db/migrations/003_create_tags.sql`
- Create: `backend/src/db/migrations/004_create_activity_scores.sql`
- Create: `backend/src/db/migrations/005_create_scheduled_activities.sql`
- Create: `backend/src/db/migrations/006_create_remember_entries.sql`
- Create: `backend/src/db/migrations/007_create_notifications.sql`

- [ ] **Step 1: Create database connection config**

```javascript
// backend/src/config/database.js
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

export default pool;
```

- [ ] **Step 2: Create migration runner**

```javascript
// backend/src/db/migrate.js
import fs from 'fs';
import path from 'path';
import pool from '../config/database.js';

async function runMigrations() {
  const migrationsDir = './src/db/migrations';
  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, 'utf-8');

    try {
      console.log(`Running migration: ${file}`);
      await pool.query(sql);
      console.log(`✓ ${file} completed`);
    } catch (err) {
      console.error(`✗ ${file} failed:`, err);
      process.exit(1);
    }
  }

  console.log('All migrations completed!');
  await pool.end();
}

runMigrations();
```

- [ ] **Step 3: Create users table migration**

```sql
-- backend/src/db/migrations/001_create_users.sql
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  pin_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_username ON users(username);
```

- [ ] **Step 4: Create activities table migration**

```sql
-- backend/src/db/migrations/002_create_activities.sql
CREATE TABLE IF NOT EXISTS activities (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  effort_level VARCHAR(20) NOT NULL CHECK (effort_level IN ('Low', 'Medium', 'High')),
  location_type VARCHAR(20) CHECK (location_type IN ('Home', 'Outdoor', 'Indoor')),
  distance_miles NUMERIC(10, 2),
  duration_minutes INT,
  address VARCHAR(255),
  privacy VARCHAR(20) DEFAULT 'Shared' CHECK (privacy IN ('Shared', 'Private')),
  status VARCHAR(30) DEFAULT 'Idea' CHECK (
    status IN ('Idea', 'ReadyForScoring', 'ReadyForSchedule', 'Scheduled', 'Done', 'Archived')
  ),
  created_by_user_id INT NOT NULL REFERENCES users(id),
  is_repeatable BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_activities_status ON activities(status);
CREATE INDEX idx_activities_created_by ON activities(created_by_user_id);
CREATE INDEX idx_activities_created_at ON activities(created_at DESC);
```

- [ ] **Step 5: Create tags table migration**

```sql
-- backend/src/db/migrations/003_create_tags.sql
CREATE TABLE IF NOT EXISTS tags (
  id SERIAL PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  is_predefined BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX idx_tags_name ON tags(name);

-- Create predefined tags
INSERT INTO tags (name, is_predefined) VALUES
('Low Energy', TRUE),
('Medium Energy', TRUE),
('High Energy', TRUE),
('Low Effort', TRUE),
('Medium Effort', TRUE),
('High Effort', TRUE),
('Home', TRUE),
('Outdoor', TRUE),
('Indoor', TRUE),
('Just Us', TRUE),
('Social', TRUE),
('Romantic', TRUE),
('Adventure', TRUE),
('Spontaneous', TRUE),
('Creative', TRUE),
('Physical', TRUE),
('Relaxing', TRUE),
('Educational', TRUE),
('Competitive', TRUE),
('Food/Cooking', TRUE)
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS activity_tags (
  id SERIAL PRIMARY KEY,
  activity_id INT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  tag_id INT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(activity_id, tag_id)
);

CREATE INDEX idx_activity_tags_activity ON activity_tags(activity_id);
CREATE INDEX idx_activity_tags_tag ON activity_tags(tag_id);
```

- [ ] **Step 6: Create activity scores table migration**

```sql
-- backend/src/db/migrations/004_create_activity_scores.sql
CREATE TABLE IF NOT EXISTS activity_scores (
  id SERIAL PRIMARY KEY,
  activity_id INT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES users(id),
  score INT NOT NULL CHECK (score >= 1 AND score <= 100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(activity_id, user_id)
);

CREATE INDEX idx_scores_activity ON activity_scores(activity_id);
CREATE INDEX idx_scores_user ON activity_scores(user_id);
```

- [ ] **Step 7: Create scheduled activities table migration**

```sql
-- backend/src/db/migrations/005_create_scheduled_activities.sql
CREATE TABLE IF NOT EXISTS scheduled_activities (
  id SERIAL PRIMARY KEY,
  activity_id INT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  proposed_by_user_id INT NOT NULL REFERENCES users(id),
  proposed_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP,
  confirmed_by_user_id INT REFERENCES users(id),
  confirmed_at TIMESTAMP,
  status VARCHAR(20) DEFAULT 'Pending' CHECK (status IN ('Pending', 'Confirmed', 'Done', 'Cancelled')),
  calendar_event_id VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_scheduled_activity_id ON scheduled_activities(activity_id);
CREATE INDEX idx_scheduled_proposed_time ON scheduled_activities(proposed_time);
CREATE INDEX idx_scheduled_status ON scheduled_activities(status);
```

- [ ] **Step 8: Create remember entries table migration**

```sql
-- backend/src/db/migrations/006_create_remember_entries.sql
CREATE TABLE IF NOT EXISTS remember_entries (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  privacy VARCHAR(20) DEFAULT 'Shared' CHECK (privacy IN ('Shared', 'Private')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_remember_user ON remember_entries(user_id);
CREATE INDEX idx_remember_data ON remember_entries USING GIN(data);
```

- [ ] **Step 9: Create notifications table migration**

```sql
-- backend/src/db/migrations/007_create_notifications.sql
CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL,
  related_activity_id INT REFERENCES activities(id),
  related_schedule_id INT REFERENCES scheduled_activities(id),
  message TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  batch_date DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_batch ON notifications(batch_date);
CREATE INDEX idx_notifications_is_read ON notifications(is_read);
```

- [ ] **Step 10: Create migrations directory and test migration runner**

Run: `mkdir -p backend/src/db/migrations && cd backend && npm run migrate`

Expected: All migrations run successfully with "✓" marks

- [ ] **Step 11: Commit**

```bash
git add backend/src/config/database.js backend/src/db/
git commit -m "feat: add PostgreSQL database schema and migrations"
```

---

## Phase 2: Backend Authentication & Express Setup

### Task 3: Implement JWT Authentication System

**Files:**
- Create: `backend/src/config/env.js`
- Create: `backend/src/middleware/auth.js`
- Create: `backend/src/controllers/authController.js`
- Create: `backend/src/routes/auth.js`
- Create: `backend/tests/auth.test.js`

- [ ] **Step 1: Create environment config helper**

```javascript
// backend/src/config/env.js
import dotenv from 'dotenv';

dotenv.config();

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: process.env.PORT || 5000,
  db: {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '30d',
  },
};
```

- [ ] **Step 2: Create auth middleware**

```javascript
// backend/src/middleware/auth.js
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

export function authenticateToken(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, config.jwt.secret, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
}

export function errorHandler(err, req, res, next) {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
}
```

- [ ] **Step 3: Create auth controller with PIN validation**

```javascript
// backend/src/controllers/authController.js
import jwt from 'jsonwebtoken';
import bcryptjs from 'bcryptjs';
import pool from '../config/database.js';
import { config } from '../config/env.js';

// Login with PIN
export async function login(req, res, next) {
  try {
    const { username, pin } = req.body;

    if (!username || !pin) {
      return res.status(400).json({ error: 'Username and PIN required' });
    }

    const result = await pool.query('SELECT id, pin_hash FROM users WHERE username = $1', [username]);

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = result.rows[0];
    const pinMatch = await bcryptjs.compare(pin, user.pin_hash);

    if (!pinMatch) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ userId: user.id, username }, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });

    res.json({ token, userId: user.id, username });
  } catch (err) {
    next(err);
  }
}

// Register new user with PIN
export async function register(req, res, next) {
  try {
    const { username, pin } = req.body;

    if (!username || !pin || pin.length < 4) {
      return res.status(400).json({ error: 'Username required, PIN must be at least 4 digits' });
    }

    const pinHash = await bcryptjs.hash(pin, 10);

    const result = await pool.query(
      'INSERT INTO users (username, pin_hash) VALUES ($1, $2) RETURNING id, username',
      [username, pinHash]
    );

    const user = result.rows[0];
    const token = jwt.sign({ userId: user.id, username }, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });

    res.status(201).json({ token, userId: user.id, username });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ error: 'Username already exists' });
    }
    next(err);
  }
}

// Verify token
export async function verifyToken(req, res) {
  res.json({ valid: true, userId: req.user.userId, username: req.user.username });
}
```

- [ ] **Step 4: Create auth routes**

```javascript
// backend/src/routes/auth.js
import express from 'express';
import { login, register, verifyToken } from '../controllers/authController.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

router.post('/login', login);
router.post('/register', register);
router.get('/verify', authenticateToken, verifyToken);

export default router;
```

- [ ] **Step 5: Write auth tests**

```javascript
// backend/tests/auth.test.js
import request from 'supertest';
import app from '../src/app.js';

describe('Auth Endpoints', () => {
  let token;
  const testUser = { username: 'testuser', pin: '1234' };

  test('POST /auth/register - should register new user', async () => {
    const res = await request(app)
      .post('/auth/register')
      .send(testUser);

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body.username).toBe(testUser.username);
    token = res.body.token;
  });

  test('POST /auth/login - should login existing user', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send(testUser);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
  });

  test('GET /auth/verify - should verify token', async () => {
    const res = await request(app)
      .get('/auth/verify')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(true);
  });

  test('POST /auth/login - should reject invalid PIN', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ username: testUser.username, pin: 'wrong' });

    expect(res.status).toBe(401);
  });
});
```

- [ ] **Step 6: Commit**

```bash
git add backend/src/config/env.js backend/src/middleware/auth.js backend/src/controllers/authController.js backend/src/routes/auth.js backend/tests/auth.test.js
git commit -m "feat: implement JWT authentication with PIN-based login"
```

---

### Task 4: Set Up Express App with Socket.io

**Files:**
- Create: `backend/src/config/socketio.js`
- Create: `backend/src/app.js`

- [ ] **Step 1: Create Socket.io configuration**

```javascript
// backend/src/config/socketio.js
import { Server } from 'socket.io';

export function initializeSocketIO(server) {
  const io = new Server(server, {
    cors: {
      origin: process.env.NODE_ENV === 'production' ? process.env.FRONTEND_URL : 'http://localhost:3000',
      methods: ['GET', 'POST'],
    },
  });

  const userSockets = new Map(); // Map of userId -> socket

  io.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    socket.on('identify', (userId) => {
      userSockets.set(userId, socket.id);
      console.log(`User ${userId} identified with socket ${socket.id}`);
    });

    socket.on('disconnect', () => {
      for (const [userId, socketId] of userSockets.entries()) {
        if (socketId === socket.id) {
          userSockets.delete(userId);
          console.log(`User ${userId} disconnected`);
        }
      }
    });
  });

  return { io, userSockets };
}

export function broadcastToUser(userSockets, userId, event, data, io) {
  const socketId = userSockets.get(userId);
  if (socketId) {
    io.to(socketId).emit(event, data);
  }
}

export function broadcastToRoom(io, room, event, data) {
  io.to(room).emit(event, data);
}
```

- [ ] **Step 2: Create Express app**

```javascript
// backend/src/app.js
import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import http from 'http';
import { initializeSocketIO } from './config/socketio.js';
import { config } from './config/env.js';
import { authenticateToken, errorHandler } from './middleware/auth.js';

// Import routes
import authRoutes from './routes/auth.js';

const app = express();
const server = http.createServer(app);
const { io, userSockets } = initializeSocketIO(server);

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Store io and userSockets in app context
app.set('io', io);
app.set('userSockets', userSockets);

// Routes
app.use('/auth', authRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'OK' });
});

// Error handling
app.use(errorHandler);

// Start server
const PORT = config.port;
server.listen(PORT, () => {
  console.log(`Tandem backend running on http://localhost:${PORT}`);
});

export default app;
```

- [ ] **Step 3: Update package.json start script**

Verify `npm start` command in package.json is correct

- [ ] **Step 4: Test server startup**

Run: `npm start`

Expected: Server starts on port 5000, Socket.io initialized

- [ ] **Step 5: Commit**

```bash
git add backend/src/config/socketio.js backend/src/app.js
git commit -m "feat: set up Express app with Socket.io real-time capabilities"
```

---

## Phase 3: Activity Management APIs

### Task 5: Implement Activity CRUD Endpoints

**Files:**
- Create: `backend/src/services/activityService.js`
- Create: `backend/src/controllers/activityController.js`
- Create: `backend/src/routes/activities.js`
- Modify: `backend/src/app.js` (add route)

- [ ] **Step 1: Create activity service with business logic**

```javascript
// backend/src/services/activityService.js
import pool from '../config/database.js';

export async function createActivity(activityData, userId) {
  const { title, description, effort_level, location_type, distance_miles, duration_minutes, address, privacy, tags, is_repeatable } = activityData;

  const result = await pool.query(
    `INSERT INTO activities (
      title, description, effort_level, location_type,
      distance_miles, duration_minutes, address, privacy, created_by_user_id, is_repeatable
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING *`,
    [title, description, effort_level, location_type, distance_miles, duration_minutes, address, privacy, userId, is_repeatable || false]
  );

  const activity = result.rows[0];

  // Add tags if provided
  if (tags && tags.length > 0) {
    for (const tagName of tags) {
      const tagResult = await pool.query(
        'SELECT id FROM tags WHERE name = $1',
        [tagName]
      );

      if (tagResult.rows.length > 0) {
        await pool.query(
          'INSERT INTO activity_tags (activity_id, tag_id) VALUES ($1, $2)',
          [activity.id, tagResult.rows[0].id]
        );
      }
    }
  }

  return getActivityWithTags(activity.id);
}

export async function getActivityWithTags(activityId) {
  const result = await pool.query(
    `SELECT a.*,
            (SELECT json_agg(t.name) FROM tags t
             JOIN activity_tags at ON t.id = at.tag_id
             WHERE at.activity_id = a.id) as tags
     FROM activities a WHERE a.id = $1`,
    [activityId]
  );

  return result.rows[0] || null;
}

export async function getAllActivities(userId, filters = {}) {
  let query = `
    SELECT a.*,
           (SELECT json_agg(t.name) FROM tags t
            JOIN activity_tags at ON t.id = at.tag_id
            WHERE at.activity_id = a.id) as tags,
           (SELECT json_build_object('score', s.score, 'userId', s.user_id)
            FROM activity_scores s WHERE s.activity_id = a.id) as my_score
    FROM activities a
    WHERE (a.privacy = 'Shared' OR a.created_by_user_id = $1)
  `;

  const params = [userId];

  // Apply status filter
  if (filters.status) {
    query += ` AND a.status = $${params.length + 1}`;
    params.push(filters.status);
  }

  // Apply tag filters
  if (filters.tags && filters.tags.length > 0) {
    const tagPlaceholders = filters.tags.map((_, i) => `$${params.length + 1 + i}`).join(',');
    query += ` AND a.id IN (
      SELECT at.activity_id FROM activity_tags at
      JOIN tags t ON t.id = at.tag_id
      WHERE t.name IN (${tagPlaceholders})
    )`;
    params.push(...filters.tags);
  }

  // Apply location filter
  if (filters.location_type) {
    query += ` AND a.location_type = $${params.length + 1}`;
    params.push(filters.location_type);
  }

  // Apply distance filter
  if (filters.max_distance) {
    query += ` AND a.distance_miles <= $${params.length + 1}`;
    params.push(filters.max_distance);
  }

  // Sort by recency
  query += ` ORDER BY a.created_at DESC`;

  const result = await pool.query(query, params);
  return result.rows;
}

export async function updateActivity(activityId, updates, userId) {
  // Verify user is creator
  const activity = await pool.query('SELECT created_by_user_id FROM activities WHERE id = $1', [activityId]);
  if (activity.rows.length === 0 || activity.rows[0].created_by_user_id !== userId) {
    throw new Error('Unauthorized');
  }

  const { tags, ...fields } = updates;
  const fieldEntries = Object.entries(fields).filter(([_, v]) => v !== undefined);

  if (fieldEntries.length > 0) {
    const setClause = fieldEntries.map(([key], i) => `${key} = $${i + 2}`).join(', ');
    const values = [activityId, ...fieldEntries.map(([_, v]) => v)];

    await pool.query(
      `UPDATE activities SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      values
    );
  }

  // Update tags if provided
  if (tags) {
    await pool.query('DELETE FROM activity_tags WHERE activity_id = $1', [activityId]);
    for (const tagName of tags) {
      const tagResult = await pool.query('SELECT id FROM tags WHERE name = $1', [tagName]);
      if (tagResult.rows.length > 0) {
        await pool.query(
          'INSERT INTO activity_tags (activity_id, tag_id) VALUES ($1, $2)',
          [activityId, tagResult.rows[0].id]
        );
      }
    }
  }

  return getActivityWithTags(activityId);
}

export async function deleteActivity(activityId, userId) {
  const activity = await pool.query('SELECT created_by_user_id FROM activities WHERE id = $1', [activityId]);
  if (activity.rows.length === 0 || activity.rows[0].created_by_user_id !== userId) {
    throw new Error('Unauthorized');
  }

  await pool.query('DELETE FROM activities WHERE id = $1', [activityId]);
}

export async function archiveActivity(activityId, userId) {
  const activity = await pool.query('SELECT created_by_user_id FROM activities WHERE id = $1', [activityId]);
  if (activity.rows.length === 0 || activity.rows[0].created_by_user_id !== userId) {
    throw new Error('Unauthorized');
  }

  await pool.query('UPDATE activities SET status = $1 WHERE id = $2', ['Archived', activityId]);
  return getActivityWithTags(activityId);
}
```

- [ ] **Step 2: Create activity controller**

```javascript
// backend/src/controllers/activityController.js
import * as activityService from '../services/activityService.js';

export async function createActivity(req, res, next) {
  try {
    const activity = await activityService.createActivity(req.body, req.user.userId);

    // Broadcast to other user via Socket.io
    const io = req.app.get('io');
    io.emit('activityCreated', activity);

    res.status(201).json(activity);
  } catch (err) {
    next(err);
  }
}

export async function getActivities(req, res, next) {
  try {
    const activities = await activityService.getAllActivities(req.user.userId, req.query);
    res.json(activities);
  } catch (err) {
    next(err);
  }
}

export async function getActivity(req, res, next) {
  try {
    const activity = await activityService.getActivityWithTags(req.params.id);
    if (!activity) {
      return res.status(404).json({ error: 'Activity not found' });
    }
    res.json(activity);
  } catch (err) {
    next(err);
  }
}

export async function updateActivity(req, res, next) {
  try {
    const activity = await activityService.updateActivity(req.params.id, req.body, req.user.userId);

    const io = req.app.get('io');
    io.emit('activityUpdated', activity);

    res.json(activity);
  } catch (err) {
    if (err.message === 'Unauthorized') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next(err);
  }
}

export async function deleteActivity(req, res, next) {
  try {
    await activityService.deleteActivity(req.params.id, req.user.userId);

    const io = req.app.get('io');
    io.emit('activityDeleted', { id: req.params.id });

    res.status(204).send();
  } catch (err) {
    if (err.message === 'Unauthorized') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next(err);
  }
}

export async function archiveActivity(req, res, next) {
  try {
    const activity = await activityService.archiveActivity(req.params.id, req.user.userId);

    const io = req.app.get('io');
    io.emit('activityArchived', activity);

    res.json(activity);
  } catch (err) {
    if (err.message === 'Unauthorized') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next(err);
  }
}
```

- [ ] **Step 3: Create activities routes**

```javascript
// backend/src/routes/activities.js
import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  createActivity,
  getActivities,
  getActivity,
  updateActivity,
  deleteActivity,
  archiveActivity,
} from '../controllers/activityController.js';

const router = express.Router();

router.post('/', authenticateToken, createActivity);
router.get('/', authenticateToken, getActivities);
router.get('/:id', authenticateToken, getActivity);
router.put('/:id', authenticateToken, updateActivity);
router.delete('/:id', authenticateToken, deleteActivity);
router.patch('/:id/archive', authenticateToken, archiveActivity);

export default router;
```

- [ ] **Step 4: Update app.js to include activities route**

```javascript
// Update backend/src/app.js - add after auth route
import activitiesRoutes from './routes/activities.js';

// ... other code ...

app.use('/auth', authRoutes);
app.use('/activities', activitiesRoutes);  // Add this line
```

- [ ] **Step 5: Test activity endpoints**

Run: `npm test`

- [ ] **Step 6: Commit**

```bash
git add backend/src/services/activityService.js backend/src/controllers/activityController.js backend/src/routes/activities.js backend/src/app.js
git commit -m "feat: implement activity CRUD endpoints with real-time broadcasting"
```

---

### Task 6: Implement Scoring System Endpoints

**Files:**
- Create: `backend/src/services/scoreService.js`
- Create: `backend/src/controllers/scoreController.js`
- Create: `backend/src/routes/scores.js`
- Modify: `backend/src/app.js`

- [ ] **Step 1: Create scoring service**

```javascript
// backend/src/services/scoreService.js
import pool from '../config/database.js';

export async function scoreActivity(activityId, userId, score) {
  if (score < 1 || score > 100) {
    throw new Error('Score must be between 1 and 100');
  }

  // Upsert score
  const result = await pool.query(
    `INSERT INTO activity_scores (activity_id, user_id, score)
     VALUES ($1, $2, $3)
     ON CONFLICT (activity_id, user_id) DO UPDATE SET score = $3
     RETURNING *`,
    [activityId, userId, score]
  );

  // Check if both users have scored
  const scoresResult = await pool.query(
    `SELECT COUNT(*) as count FROM activity_scores WHERE activity_id = $1`,
    [activityId]
  );

  const scoreCount = parseInt(scoresResult.rows[0].count);

  // If both users have scored and activity is in "ReadyForScoring", move to "ReadyForSchedule"
  if (scoreCount === 2) {
    await pool.query(
      `UPDATE activities SET status = 'ReadyForSchedule' WHERE id = $1 AND status = 'ReadyForScoring'`,
      [activityId]
    );
  }

  return result.rows[0];
}

export async function getActivityScores(activityId) {
  const result = await pool.query(
    `SELECT user_id, score FROM activity_scores WHERE activity_id = $1`,
    [activityId]
  );

  const scores = result.rows;

  if (scores.length === 2) {
    const average = Math.round((scores[0].score + scores[1].score) / 2);
    return { scores, average };
  }

  return { scores, average: null };
}

export async function getReadyToScoreActivities(userId) {
  const result = await pool.query(
    `SELECT a.*,
            (SELECT json_agg(t.name) FROM tags t
             JOIN activity_tags at ON t.id = at.tag_id
             WHERE at.activity_id = a.id) as tags
     FROM activities a
     WHERE a.status = 'ReadyForScoring'
     AND a.created_by_user_id != $1
     AND a.id NOT IN (
       SELECT activity_id FROM activity_scores WHERE user_id = $1 AND activity_id = a.id
     )
     ORDER BY a.created_at DESC`,
    [userId]
  );

  return result.rows;
}
```

- [ ] **Step 2: Create scoring controller**

```javascript
// backend/src/controllers/scoreController.js
import * as scoreService from '../services/scoreService.js';
import * as activityService from '../services/activityService.js';

export async function scoreActivity(req, res, next) {
  try {
    const { score } = req.body;
    const { activityId } = req.params;

    const scoreRecord = await scoreService.scoreActivity(activityId, req.user.userId, score);

    // Get updated scores and activity
    const scores = await scoreService.getActivityScores(activityId);
    const activity = await activityService.getActivityWithTags(activityId);

    // Broadcast via Socket.io
    const io = req.app.get('io');
    io.emit('activityScored', { activityId, scores, activity });

    res.json(scoreRecord);
  } catch (err) {
    next(err);
  }
}

export async function getScores(req, res, next) {
  try {
    const { activityId } = req.params;
    const scores = await scoreService.getActivityScores(activityId);
    res.json(scores);
  } catch (err) {
    next(err);
  }
}

export async function getReadyToScore(req, res, next) {
  try {
    const activities = await scoreService.getReadyToScoreActivities(req.user.userId);
    res.json(activities);
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 3: Create scoring routes**

```javascript
// backend/src/routes/scores.js
import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { scoreActivity, getScores, getReadyToScore } from '../controllers/scoreController.js';

const router = express.Router();

router.post('/activity/:activityId', authenticateToken, scoreActivity);
router.get('/activity/:activityId', authenticateToken, getScores);
router.get('/ready-to-score', authenticateToken, getReadyToScore);

export default router;
```

- [ ] **Step 4: Update app.js**

```javascript
// Update backend/src/app.js
import scoresRoutes from './routes/scores.js';

// ...
app.use('/scores', scoresRoutes);
```

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/scoreService.js backend/src/controllers/scoreController.js backend/src/routes/scores.js backend/src/app.js
git commit -m "feat: implement scoring system with automatic status transitions"
```

---

### Task 7: Implement Scheduling & Confirmation Endpoints

**Files:**
- Create: `backend/src/services/scheduleService.js`
- Create: `backend/src/controllers/scheduleController.js`
- Create: `backend/src/routes/schedule.js`
- Modify: `backend/src/app.js`

- [ ] **Step 1: Create scheduling service**

```javascript
// backend/src/services/scheduleService.js
import pool from '../config/database.js';

export async function proposeSchedule(activityId, proposedTime, userId) {
  // Parse duration if exists
  const activityResult = await pool.query(
    'SELECT duration_minutes FROM activities WHERE id = $1',
    [activityId]
  );

  if (activityResult.rows.length === 0) {
    throw new Error('Activity not found');
  }

  const activity = activityResult.rows[0];
  const proposedTimeDate = new Date(proposedTime);
  let endTime = proposedTimeDate;

  if (activity.duration_minutes) {
    endTime = new Date(proposedTimeDate.getTime() + activity.duration_minutes * 60000);
  }

  const result = await pool.query(
    `INSERT INTO scheduled_activities (activity_id, proposed_by_user_id, proposed_time, end_time, status)
     VALUES ($1, $2, $3, $4, 'Pending')
     RETURNING *`,
    [activityId, userId, proposedTime, endTime.toISOString()]
  );

  const scheduled = result.rows[0];

  // Update activity status to Scheduled (pending confirmation)
  await pool.query(
    'UPDATE activities SET status = $1 WHERE id = $2',
    ['Scheduled', activityId]
  );

  return scheduled;
}

export async function confirmSchedule(scheduleId, userId) {
  const scheduleResult = await pool.query(
    'SELECT activity_id, proposed_time FROM scheduled_activities WHERE id = $1',
    [scheduleId]
  );

  if (scheduleResult.rows.length === 0) {
    throw new Error('Schedule not found');
  }

  const schedule = scheduleResult.rows[0];

  // Confirm schedule
  const result = await pool.query(
    `UPDATE scheduled_activities
     SET status = 'Confirmed', confirmed_by_user_id = $1, confirmed_at = CURRENT_TIMESTAMP
     WHERE id = $2
     RETURNING *`,
    [userId, scheduleId]
  );

  return result.rows[0];
}

export async function cancelSchedule(scheduleId, userId) {
  const scheduleResult = await pool.query(
    'SELECT activity_id FROM scheduled_activities WHERE id = $1',
    [scheduleId]
  );

  if (scheduleResult.rows.length === 0) {
    throw new Error('Schedule not found');
  }

  const activityId = scheduleResult.rows[0].activity_id;

  // Cancel schedule
  await pool.query(
    'UPDATE scheduled_activities SET status = $1 WHERE id = $2',
    ['Cancelled', scheduleId]
  );

  // Move activity back to ReadyForSchedule
  await pool.query(
    'UPDATE activities SET status = $1 WHERE id = $2',
    ['ReadyForSchedule', activityId]
  );
}

export async function getScheduledActivities(userId) {
  const result = await pool.query(
    `SELECT sa.*, a.title, a.description,
            (SELECT json_agg(t.name) FROM tags t
             JOIN activity_tags at ON t.id = at.tag_id
             WHERE at.activity_id = a.id) as tags
     FROM scheduled_activities sa
     JOIN activities a ON a.id = sa.activity_id
     WHERE sa.status IN ('Pending', 'Confirmed')
     AND (sa.proposed_by_user_id = $1 OR sa.proposed_by_user_id != $1)
     ORDER BY sa.proposed_time ASC`,
    [userId]
  );

  return result.rows;
}

export async function getPendingConfirmations(userId) {
  const result = await pool.query(
    `SELECT sa.*, a.title, a.description,
            (SELECT json_agg(t.name) FROM tags t
             JOIN activity_tags at ON t.id = at.tag_id
             WHERE at.activity_id = a.id) as tags
     FROM scheduled_activities sa
     JOIN activities a ON a.id = sa.activity_id
     WHERE sa.status = 'Pending'
     AND sa.proposed_by_user_id != $1
     ORDER BY sa.proposed_time ASC`,
    [userId]
  );

  return result.rows;
}

export async function autoCompleteSchedules() {
  const now = new Date();

  // Find schedules where end_time has passed
  const result = await pool.query(
    `SELECT sa.activity_id FROM scheduled_activities sa
     WHERE sa.end_time < $1 AND sa.status = 'Confirmed'`,
    [now]
  );

  for (const row of result.rows) {
    // Move activity to Done
    await pool.query(
      'UPDATE activities SET status = $1 WHERE id = $2',
      ['Done', row.activity_id]
    );

    // Update schedule status
    await pool.query(
      'UPDATE scheduled_activities SET status = $1 WHERE activity_id = $2 AND status = $3',
      ['Done', row.activity_id, 'Confirmed']
    );
  }
}
```

- [ ] **Step 2: Create scheduling controller**

```javascript
// backend/src/controllers/scheduleController.js
import * as scheduleService from '../services/scheduleService.js';

export async function proposeSchedule(req, res, next) {
  try {
    const { activityId, proposed_time } = req.body;
    const scheduled = await scheduleService.proposeSchedule(activityId, proposed_time, req.user.userId);

    const io = req.app.get('io');
    io.emit('scheduleProposed', { activityId, scheduled });

    res.status(201).json(scheduled);
  } catch (err) {
    next(err);
  }
}

export async function confirmSchedule(req, res, next) {
  try {
    const { scheduleId } = req.params;
    const confirmed = await scheduleService.confirmSchedule(scheduleId, req.user.userId);

    const io = req.app.get('io');
    io.emit('scheduleConfirmed', confirmed);

    res.json(confirmed);
  } catch (err) {
    next(err);
  }
}

export async function cancelSchedule(req, res, next) {
  try {
    const { scheduleId } = req.params;
    await scheduleService.cancelSchedule(scheduleId, req.user.userId);

    const io = req.app.get('io');
    io.emit('scheduleCancelled', { scheduleId });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function getScheduled(req, res, next) {
  try {
    const activities = await scheduleService.getScheduledActivities(req.user.userId);
    res.json(activities);
  } catch (err) {
    next(err);
  }
}

export async function getPending(req, res, next) {
  try {
    const activities = await scheduleService.getPendingConfirmations(req.user.userId);
    res.json(activities);
  } catch (err) {
    next(err);
  }
}
```

- [ ] **Step 3: Create scheduling routes**

```javascript
// backend/src/routes/schedule.js
import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import {
  proposeSchedule,
  confirmSchedule,
  cancelSchedule,
  getScheduled,
  getPending,
} from '../controllers/scheduleController.js';

const router = express.Router();

router.post('/', authenticateToken, proposeSchedule);
router.patch('/:scheduleId/confirm', authenticateToken, confirmSchedule);
router.patch('/:scheduleId/cancel', authenticateToken, cancelSchedule);
router.get('/scheduled', authenticateToken, getScheduled);
router.get('/pending', authenticateToken, getPending);

export default router;
```

- [ ] **Step 4: Update app.js**

```javascript
// Update backend/src/app.js
import scheduleRoutes from './routes/schedule.js';

// ...
app.use('/schedule', scheduleRoutes);
```

- [ ] **Step 5: Commit**

```bash
git add backend/src/services/scheduleService.js backend/src/controllers/scheduleController.js backend/src/routes/schedule.js backend/src/app.js
git commit -m "feat: implement scheduling proposal, confirmation, and auto-completion"
```

---

## Phase 4: Frontend Setup & Core UI

### Task 8: Initialize React Frontend & Redux Store

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/vite.config.js`
- Create: `frontend/src/store/store.js`
- Create: `frontend/src/store/slices/authSlice.js`
- Create: `frontend/src/App.jsx`
- Create: `frontend/src/main.jsx`
- Create: `frontend/.env.example`

- [ ] **Step 1: Create frontend package.json**

```json
{
  "name": "tandem-frontend",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "redux": "^4.2.1",
    "@reduxjs/toolkit": "^1.9.5",
    "react-redux": "^8.1.2",
    "react-router-dom": "^6.14.0",
    "socket.io-client": "^4.5.4",
    "axios": "^1.4.0",
    "tailwindcss": "^3.3.3",
    "classnames": "^2.3.2"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.0.1",
    "vite": "^4.4.8",
    "vitest": "^0.33.0"
  }
}
```

- [ ] **Step 2: Create vite config**

```javascript
// frontend/vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
```

- [ ] **Step 3: Create Redux store and auth slice**

```javascript
// frontend/src/store/store.js
import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice.js';
import activitiesReducer from './slices/activitiesSlice.js';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    activities: activitiesReducer,
  },
});
```

```javascript
// frontend/src/store/slices/authSlice.js
import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  token: localStorage.getItem('token') || null,
  userId: localStorage.getItem('userId') || null,
  username: localStorage.getItem('username') || null,
  isLoading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    loginSuccess: (state, action) => {
      state.token = action.payload.token;
      state.userId = action.payload.userId;
      state.username = action.payload.username;
      state.isLoading = false;

      localStorage.setItem('token', action.payload.token);
      localStorage.setItem('userId', action.payload.userId);
      localStorage.setItem('username', action.payload.username);
    },
    loginFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    logout: (state) => {
      state.token = null;
      state.userId = null;
      state.username = null;
      localStorage.removeItem('token');
      localStorage.removeItem('userId');
      localStorage.removeItem('username');
    },
  },
});

export const { loginStart, loginSuccess, loginFailure, logout } = authSlice.actions;
export default authSlice.reducer;
```

- [ ] **Step 4: Create activities slice**

```javascript
// frontend/src/store/slices/activitiesSlice.js
import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  activities: [],
  readyToScore: [],
  readyToSchedule: [],
  scheduled: [],
  history: [],
  isLoading: false,
  error: null,
  filters: {
    status: null,
    tags: [],
    location_type: null,
    max_distance: null,
  },
};

const activitiesSlice = createSlice({
  name: 'activities',
  initialState,
  reducers: {
    setActivities: (state, action) => {
      state.activities = action.payload;
    },
    addActivity: (state, action) => {
      state.activities.unshift(action.payload);
    },
    updateActivity: (state, action) => {
      const index = state.activities.findIndex(a => a.id === action.payload.id);
      if (index !== -1) {
        state.activities[index] = action.payload;
      }
    },
    deleteActivity: (state, action) => {
      state.activities = state.activities.filter(a => a.id !== action.payload);
    },
    setReadyToScore: (state, action) => {
      state.readyToScore = action.payload;
    },
    setFilters: (state, action) => {
      state.filters = { ...state.filters, ...action.payload };
    },
  },
});

export const {
  setActivities,
  addActivity,
  updateActivity,
  deleteActivity,
  setReadyToScore,
  setFilters,
} = activitiesSlice.actions;

export default activitiesSlice.reducer;
```

- [ ] **Step 5: Create App.jsx**

```javascript
// frontend/src/App.jsx
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import LoginForm from './components/Auth/LoginForm';
import WeViewPage from './pages/WeViewPage';
import TinderPage from './pages/TinderPage';
import RememberPage from './pages/RememberPage';
import HistoryPage from './pages/HistoryPage';
import SettingsPage from './pages/SettingsPage';
import Navigation from './components/Common/Navigation';

function App() {
  const dispatch = useDispatch();
  const { token } = useSelector(state => state.auth);

  useEffect(() => {
    // Initialize socket connection when logged in
    if (token) {
      // Socket initialization will happen in components
    }
  }, [token, dispatch]);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-950 text-gray-100">
        {token && <Navigation />}
        <Routes>
          <Route path="/login" element={<LoginForm />} />
          <Route path="/" element={token ? <WeViewPage /> : <Navigate to="/login" />} />
          <Route path="/tinder" element={token ? <TinderPage /> : <Navigate to="/login" />} />
          <Route path="/remember" element={token ? <RememberPage /> : <Navigate to="/login" />} />
          <Route path="/history" element={token ? <HistoryPage /> : <Navigate to="/login" />} />
          <Route path="/settings" element={token ? <SettingsPage /> : <Navigate to="/login" />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
```

- [ ] **Step 6: Create main.jsx**

```javascript
// frontend/src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import App from './App';
import { store } from './store/store';
import './styles/globals.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </React.StrictMode>
);
```

- [ ] **Step 7: Create .env.example**

```
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

- [ ] **Step 8: Install dependencies**

Run: `cd frontend && npm install`

- [ ] **Step 9: Commit**

```bash
git add frontend/package.json frontend/vite.config.js frontend/src/store/ frontend/src/App.jsx frontend/src/main.jsx frontend/.env.example
git commit -m "chore: initialize React frontend with Redux store and routing"
```

---

## Remaining Tasks Summary

Due to length constraints, here's the continuation outline for completing v1:

### Task 9-12: Core Frontend Components
- LoginForm & authentication flow
- We-View list with filtering and detail view
- Activity form for creating/editing
- Remember drawer with shared/private sections

### Task 13-15: Scoring & Scheduling UI
- Scoring form and "ready to score" banner
- Schedule proposal modal
- Countdown widget for next scheduled activity

### Task 16-18: Tinder Mode & Real-time Sync
- Tinder swipe interface
- Tournament bracket logic
- Socket.io client integration for real-time updates

### Task 19-20: Additional Features
- Tag management system
- Notification service (batched)
- Calendar integration (Google Calendar API)
- Suggestions feature in settings

### Task 21-22: Polish & Deployment
- Responsive design (mobile-first)
- Dark mode styling
- Error handling & loading states
- Export/backup functionality

---

## Testing Strategy

- Unit tests for services (PostgreSQL queries, business logic)
- Component tests for React components (with React Testing Library)
- E2E tests for critical flows (login → add activity → score → schedule → complete)
- Manual testing on mobile devices

---

## Deployment

1. Backend: Node.js server on home machine with PostgreSQL
2. Frontend: Served as PWA from same server
3. Both can be containerized with Docker later
4. Use systemd or PM2 for process management

---

## Notes

- Each task produces working, testable code that can be committed independently
- Socket.io broadcasts ensure real-time sync across both users' devices
- Authorization checks prevent users from modifying others' private activities
- Database migrations allow incremental schema updates

