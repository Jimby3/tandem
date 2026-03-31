# External Integrations

**Analysis Date:** 2024-03-31

## APIs & External Services

**Google Calendar:**
- Service: Google Calendar API (v3)
- What it's used for: Creating scheduled activities as calendar events, deleting events, checking time conflicts
  - SDK/Client: `googleapis` (v171.4.0)
  - Implementation: `/home/jimby/tandem/backend/src/services/calendarService.js`
  - Auth: OAuth2 flow with `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET`, `GOOGLE_CALENDAR_REDIRECT_URL`
  - Scope: `https://www.googleapis.com/auth/calendar`
  - Usage:
    - `getAuthUrl()` - Generate OAuth consent URL
    - `getTokensFromCode(code)` - Exchange auth code for access/refresh tokens
    - `createCalendarEvent(tokens, eventData)` - Create calendar event
    - `deleteCalendarEvent(tokens, eventId)` - Delete event
    - `checkConflicts(tokens, startTime, endTime)` - List conflicting events

## Data Storage

**Databases:**
- PostgreSQL 14-alpine
  - Connection: `DATABASE_URL=postgres://user:password@host:port/database`
  - Fallback individual env vars: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
  - Client: `pg` (node-postgres v8.13.3) in `/home/jimby/tandem/backend/src/config/database.js`
  - Pool configuration: Connection pooling via `new Pool()` from pg
  - Error handling: Logs unexpected idle client errors and exits on critical failures
  - Database name: `tandem_db` (default)

**File Storage:**
- Local filesystem only - No cloud storage integration detected

**Caching:**
- None - No caching layer (Redis, Memcached) detected

## Authentication & Identity

**Auth Provider:**
- Custom JWT-based authentication
  - Implementation: `/home/jimby/tandem/backend/src/middleware/auth.js`
  - Framework: `jsonwebtoken` (v9.0.2)
  - Mechanism:
    - Users register/login with username and PIN
    - PIN hashed with bcryptjs (salt rounds: 10)
    - JWT issued on successful login: `{ id, username }` payload
    - Expiration: `JWT_EXPIRES_IN` (default: 30 days)
    - Frontend stores token in localStorage
    - API requests include `Authorization: Bearer <token>` header
    - Backend middleware `authenticateToken()` verifies token in `authorization` header
  - Endpoints:
    - `POST /auth/register` - Create new user (username + PIN)
    - `POST /auth/login` - Get JWT token
    - `GET /auth/verify` - Verify current token (requires authentication)
  - Controllers: `/home/jimby/tandem/backend/src/controllers/authController.js`

**Google OAuth (Optional):**
- For Calendar integration only
- Uses Google OAuth2 flow via `googleapis` library
- Redirect URL: `http://localhost:5000/auth/google/callback` (configurable)

## Monitoring & Observability

**Error Tracking:**
- None detected - No external error tracking service (Sentry, DataDog, etc.)

**Logs:**
- Console logging only
  - Backend: Simple `console.log()` and `console.error()` statements
  - Request logging: `[req] ${method} ${url}` in `/home/jimby/tandem/backend/src/app.js`
  - Socket.io events: Connection/disconnect/identify logs
  - Cron job logging: Schedule auto-completion results
  - Error handler: `[errorHandler]` logs errors before responding

## CI/CD & Deployment

**Hosting:**
- Docker containerized deployment
- Services defined in `/home/jimby/tandem/docker-compose.yml`:
  1. PostgreSQL database (`postgres:14-alpine`)
  2. Express backend (Node.js 22-alpine)
  3. Vite frontend (Node.js 22-alpine)

**CI Pipeline:**
- None detected - No GitHub Actions, GitLab CI, Jenkins, etc.

**Container Configuration:**
- Backend Dockerfile: `/home/jimby/tandem/backend/Dockerfile`
  - Base: `node:22-alpine`
  - Exposes port: 5000
  - Starts with: `node src/app.js`
- Frontend Dockerfile: `/home/jimby/tandem/frontend/Dockerfile`
  - Base: `node:22-alpine`
  - Exposes port: 3000
  - Starts with: `npx vite --host 0.0.0.0`

## Environment Configuration

**Required env vars:**
- `DATABASE_URL` or `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
- `PORT` (backend, default: 5000)
- `NODE_ENV` (production|development)
- `JWT_SECRET` (required for token signing)
- `CORS_ORIGIN` (allowed frontend URL)
- `GOOGLE_CALENDAR_CLIENT_ID` (optional, for calendar sync)
- `GOOGLE_CALENDAR_CLIENT_SECRET` (optional)
- `GOOGLE_CALENDAR_REDIRECT_URL` (optional, default: http://localhost:5000/auth/google/callback)
- `VITE_API_URL` (frontend, backend API URL)
- `VITE_SOCKET_URL` (frontend, Socket.io server URL)

**Secrets location:**
- `.env` file at project root (not committed)
- Docker Compose: Uses `env_file: - .env` to inject into containers
- Never committed to git (in `.gitignore`)

## Webhooks & Callbacks

**Incoming:**
- None detected - No webhook endpoints for external services

**Outgoing:**
- Google Calendar OAuth callback: `GET /auth/google/callback` (planned but not yet implemented in visible code)
- No other external service callbacks detected

## Real-time Communication

**Socket.io:**
- Full-duplex WebSocket-based communication
- Configuration: `/home/jimby/tandem/backend/src/config/socketio.js`
- Server: `socket.io` (v4.8.1)
- Client: `socket.io-client` (v4.8.1) in `/home/jimby/tandem/frontend/src/services/socket.js`
- Connection flow:
  1. Client connects with `io(SOCKET_URL)`
  2. Client sends `identify` event with `{ userId }`
  3. Server maps userId → socketId for targeted messaging
  4. CORS enabled with configurable origin
- Use cases (tracked via events):
  - Schedule synchronization: `socketProposed`, `socketConfirmed`, `socketCancelled`
  - Remember items: `socketCreated`, `socketUpdated`, `socketDeleted`
  - Real-time updates: `schedulesAutoCompleted`
  - Broadcasting: Multiple controllers use `broadcastToUser()` and `broadcastToAll()`
- Controllers using Socket.io: `/home/jimby/tandem/backend/src/controllers/`
  - `activityController.js`
  - `scheduleController.js`
  - `rememberController.js`
  - `tinderController.js`
  - `deletionRequestController.js`

## API Communication Patterns

**Frontend to Backend:**
- HTTP client: Axios (`axios` v1.7.9) in `/home/jimby/tandem/frontend/src/services/api.js`
- Base URL: `VITE_API_URL` environment variable
- Authentication: Automatic `Authorization: Bearer <token>` header injection
- Request interceptor adds token from localStorage if present
- Endpoints routed via Vite proxy during development (see `vite.config.js`)

**Backend Routes:**
- Route structure in `/home/jimby/tandem/backend/src/routes/`:
  - `/auth` - Authentication
  - `/activities` - Activities CRUD
  - `/scores` - Scoring system
  - `/schedule` - Scheduling
  - `/remember` - Remember/notes feature
  - `/tags` - Tags management
  - `/notifications` - Notifications
  - `/suggestions` - Suggestions
  - `/tinder` - Tinder-style swiping
  - `/deletion-requests` - Data deletion requests
- Health check: `GET /health` returns `{ status: 'ok', timestamp }`

---

*Integration audit: 2024-03-31*
