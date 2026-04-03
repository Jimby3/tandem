# Tandem Development Guide

## Quick Start

**Start everything:**
```bash
# 1. Start database
docker-compose up -d

# 2. Start backend (in one terminal)
cd backend && npm run dev

# 3. Start frontend (in another terminal)
cd frontend && npm run dev
```

**Access the app:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:5000

## What's Running

- **Database**: PostgreSQL in Docker container (port 5432)
- **Backend**: Node.js with nodemon (auto-reload on file changes)
- **Frontend**: Vite dev server with hot module reload

## Stop Everything

```bash
# Stop frontend/backend: Ctrl+C in their terminals

# Stop database:
docker-compose down
```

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
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```
