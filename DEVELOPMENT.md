# Tandem Development Guide

## Quick Start

**Start everything:**
```bash
./tandem.sh start
```

This starts the DB container (if not running) and launches the SvelteKit app under PM2.

**Access the app:**
- App: http://localhost:3002

## Tests

- `npm test` — unit tests; DB integration suites skip unless `DATABASE_URL` is set
- `npm run test:db` — full suite including DB integration tests, run serially against the dedicated `tandem_test` database (create once with `docker exec tandem_db psql -U tandem -d postgres -c "CREATE DATABASE tandem_test;"`)

## What's Running

- **Database**: PostgreSQL in Docker (`tandem_db`, port 5432)
- **App**: SvelteKit with Vite HMR (frontend + API routes in one process)
- **Runtime**: Local Node process via PM2

## Stop Everything

```bash
./tandem.sh stop
```

## Restart App

```bash
./tandem.sh restart
```

## Why This Setup?

- Single process — no separate frontend/backend
- Vite HMR for instant frontend changes
- SvelteKit server routes for API (no Express)
- No container rebuilds needed

## Database

PostgreSQL runs in Docker. App connects via `DATABASE_URL` in `.env`.

**Run migrations:**
```bash
./tandem.sh migrate
# or: npm run db:migrate
```

**Reset DB (dev only):**
```bash
npm run db:reset
```

**Seed users:**
```bash
npm run db:seed
```

## Running Tests

```bash
npm test
```

## Project Structure

```
src/
├── routes/
│   ├── (app)/        # Protected app pages
│   ├── api/          # REST + Socket.io API endpoints
│   └── login/
├── lib/
│   ├── server/       # Server-only code (DB, services, push)
│   ├── components/   # Svelte UI components
│   └── stores/       # Svelte stores
static/               # Static assets + service worker
migrations/           # SQL migration files
scripts/              # DB utilities (migrate, seed, reset)
```
