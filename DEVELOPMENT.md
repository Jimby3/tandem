# Tandem Development Guide

## Quick Start

**Start everything:**
```bash
./tandem.sh start
```

This is the recommended startup path. It starts Postgres, frees ports `3000/5000` if stale processes are holding them, and starts backend/frontend under PM2.

**Access the app:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## What's Running

- **Database**: PostgreSQL in Docker (`tandem_db`, port 5432)
- **Backend**: Node.js with nodemon (auto-reload on file changes)
- **Frontend**: Vite dev server with hot module reload
- **App runtime**: Local Node processes (not app containers)

## Stop Everything

```bash
./tandem.sh stop
```

## Recover From Port Conflicts

If nodemon or Vite reports address-in-use errors, run:

```bash
./tandem.sh restart
```

This reclaims ports `3000/5000` and restarts both app processes cleanly.

## Why This Setup?

Simple and fast:
- ✅ Frontend hot reload (instant changes)
- ✅ Backend auto-restart (nodemon watches files)
- ✅ No container rebuilds
- ✅ Direct debugging in your terminal

## Database Connection

Backend connects to PostgreSQL at `localhost:5432` (configured in `.env`).

## Running Migrations

```bash
cd backend
npm run migrate
```

## Running Tests

```bash
# Backend fast/unit tests (default)
cd backend
npm test

# Backend DB integration tests (destructive; requires DB access)
cd backend
npm run test:db

# Frontend tests
cd frontend
npm test
```
