# Technology Stack

**Analysis Date:** 2024-03-31

## Languages

**Primary:**
- JavaScript - Backend (Node.js) and Frontend (React)
- JSX - React components in frontend

## Runtime

**Environment:**
- Node.js 22.x - Required minimum (`"engines": {"node": ">=22"}`)

**Package Manager:**
- npm - Used for both backend and frontend
- Lockfiles: `package-lock.json` present in both `backend/` and `frontend/`

## Frameworks

**Core:**
- Express.js 4.19.2 - Backend HTTP server (`/home/jimby/tandem/backend/src/app.js`)
- React 18.3.1 - Frontend UI library
- Vite 6.1.0 - Frontend build tool and dev server (`/home/jimby/tandem/frontend/vite.config.js`)

**State Management:**
- Redux 5.0.1 - Frontend state management
- Redux Toolkit 2.5.1 - Simplified Redux patterns (`/home/jimby/tandem/frontend/src/store/slices/`)

**Routing:**
- React Router DOM 6.28.2 - Frontend client-side routing

**Real-time Communication:**
- Socket.io 4.8.1 - WebSocket communication for real-time updates
  - Backend: `socket.io` server in `/home/jimby/tandem/backend/src/config/socketio.js`
  - Frontend: `socket.io-client` for client connections
  - Configured with CORS in Socket.io (`corsOrigin` parameter in `initSocketIO()`)

**Testing:**
- Jest 29.7.0 - Backend unit and integration testing (`backend/package.json`)
- Vitest 3.0.5 - Frontend testing
- Supertest 7.0.0 - HTTP assertion library for backend tests

**Styling:**
- Tailwind CSS 3.4.17 - Utility-first CSS framework
  - Config: `/home/jimby/tandem/frontend/tailwind.config.js`
  - Supports dark mode: `darkMode: 'class'`
- PostCSS 8.5.8 - CSS processor
- Autoprefixer 10.4.27 - Automatic vendor prefixes

**Build/Dev Tools:**
- Vite 6.1.0 - Module bundler and dev server (`/home/jimby/tandem/frontend/vite.config.js`)
- Nodemon 3.1.9 - Automatic restart on file changes (dev only)

## Key Dependencies

**Critical:**
- Express 4.19.2 - Core backend framework
- React 18.3.1 - Core frontend framework
- Socket.io 4.8.1 - Real-time communication (bi-directional)
- Axios 1.7.9 - HTTP client for frontend API calls (`/home/jimby/tandem/frontend/src/services/api.js`)
- PostgreSQL (pg) 8.13.3 - SQL database client

**Authentication:**
- jsonwebtoken 9.0.2 - JWT token creation and verification
- bcryptjs 2.4.3 - Password hashing for PIN authentication

**Google Integration:**
- googleapis 171.4.0 - Google Calendar API client (`/home/jimby/tandem/backend/src/services/calendarService.js`)
  - Used for creating/deleting calendar events and checking conflicts

**Middleware & Utilities:**
- cors 2.8.5 - CORS middleware for Express
- body-parser 1.20.3 - JSON/URL-encoded body parsing
- dotenv 16.4.7 - Environment variable loading
- classnames 2.5.1 - Dynamic CSS class generation for React

## Configuration

**Environment:**
- `.env` file for configuration (exists at `/home/jimby/tandem/.env`)
- `.env.example` as template at `/home/jimby/tandem/.env.example`
- Environment variables use `process.env` in Node.js
- Frontend uses `import.meta.env.VITE_*` pattern for Vite (only variables prefixed `VITE_` are exposed to browser)

**Key environment variables:**
```
# Database
DATABASE_URL=postgres://user:password@host:port/db
# or: POSTGRES_USER, POSTGRES_PASSWORD, DB_HOST, DB_PORT, DB_NAME

# Backend
PORT=5000
NODE_ENV=production|development
JWT_SECRET=<long-random-string>
JWT_EXPIRES_IN=30d
CORS_ORIGIN=http://localhost:3000

# Google Calendar OAuth
GOOGLE_CALENDAR_CLIENT_ID=<google-oauth-client-id>
GOOGLE_CALENDAR_CLIENT_SECRET=<google-oauth-client-secret>
GOOGLE_CALENDAR_REDIRECT_URL=http://localhost:5000/auth/google/callback

# Frontend
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

**Backend config location:** `/home/jimby/tandem/backend/src/config/env.js`

**Build:**
- Vite configuration: `/home/jimby/tandem/frontend/vite.config.js`
  - Dev server port: 3000
  - Proxy to backend at http://localhost:5000
  - WebSocket proxy for Socket.io at `/socket.io`
- Jest configuration: In `backend/package.json` (inline config)
  - Transform: none (uses ES modules as-is)
  - Test environment: Node.js
  - Test files: `**/tests/**/*.test.js`

## Platform Requirements

**Development:**
- Node.js 22.x or higher
- npm (comes with Node.js)
- Docker and Docker Compose (for containerized development)

**Production:**
- Docker container stack
- PostgreSQL 14+ (via Docker image `postgres:14-alpine`)
- Node.js 22-alpine runtime (in Docker)

**Deployment:**
- Docker Compose orchestration (see `/home/jimby/tandem/docker-compose.yml`)
- Three services: PostgreSQL, Express backend, Vite frontend
- Networking: Docker bridge network `tandem_net`
- Volume: Named PostgreSQL data volume `tandem_pgdata`

---

*Stack analysis: 2024-03-31*
