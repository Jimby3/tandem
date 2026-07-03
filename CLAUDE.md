# Deployment Workflow

## Runtime Setup

The app runs as a single SvelteKit process with a Dockerized database:

- **Port 3002 (App):** SvelteKit dev server (Vite HMR) — 3000/3001 are taken by the discord-transcriber stack, do not reuse them
- **Port 5432 (Database):** PostgreSQL in Docker (`tandem_db`)

## Workflow

1. Start with `./tandem.sh start`
2. Make code changes in the repo
3. Frontend updates via Vite HMR on localhost:3002
4. Backend (SvelteKit server routes) updates automatically
5. Git push when satisfied

## Important Notes

- Docker is used for the database only
- App runs as a single local Node process (PM2)
- No separate frontend/backend — everything is in `src/`

## Restart Everything

```bash
./tandem.sh restart
docker restart tandem_db
```

App: localhost:3002

## Migrations

```bash
./tandem.sh migrate
# or: npm run db:migrate
```
