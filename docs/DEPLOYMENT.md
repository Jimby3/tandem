# Deployment Workflow

## Environment Setup

Tandem runs with local Node processes and a Dockerized database:

- **Port 3000 (Frontend):** Vite dev server
- **Port 5000 (Backend):** Node API
- **Port 5432 (Database):** PostgreSQL in Docker (`tandem_db`)

## Development Workflow

1. **Start stack** with `./tandem.sh start`
2. **Make code changes** in the repo
3. **Frontend auto-updates** - Changes hot-reload on port 3000
4. **Backend auto-restarts** via nodemon
5. **Validate locally** then commit/push

## Port Details

### Port 3000 - Frontend
- Vite dev server with hot module reload
- Access: http://localhost:3000

### Port 5000 - Backend
- Node API (`npm run dev`, nodemon)
- Access: http://localhost:5000

**Quick backend restart (PM2-managed):**
```bash
pm2 restart tandem-backend
```

## Restart Everything

To restart app processes and DB:
```bash
./tandem.sh restart
docker restart tandem_db
```

If PM2 apps are not running yet:
```bash
pm2 start ecosystem.config.cjs
pm2 save
```

If port conflicts happen (e.g., stale nodemon/vite processes), `./tandem.sh start` and `./tandem.sh restart` automatically clear ports `3000` and `5000` before launching processes.

## Accessing from Phone

Via Tailscale network:
- Frontend: http://home-server.tail7ea870.ts.net:3000
- Backend: http://home-server.tail7ea870.ts.net:5000
