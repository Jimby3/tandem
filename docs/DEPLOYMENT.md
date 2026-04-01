# Deployment Workflow

## Environment Setup

Tandem runs on **two ports** with a shared database:

- **Port 3001 (Dev):** Development frontend with hot-reload (npm start)
- **Port 3000 (Prod):** Production frontend (built, static files)
- **Port 5000 (Backend):** Shared backend API for both environments
- **Database:** Shared PostgreSQL for both environments

## Development Workflow

1. **Make code changes** in the repo
2. **Dev auto-updates** - Changes automatically hot-reload on localhost:3001
3. **Test on dev** (http://home-server.tail7ea870.ts.net:3001)
4. **Promote to prod** when ready - Click "🚀 Promote to Prod" button in dev app
5. **Test on prod** (http://home-server.tail7ea870.ts.net:3000)
6. **Git commit** when satisfied

## Port Details

### Port 3001 - Development
- Hot-reload enabled for **frontend only**
- Instant feedback on frontend code changes
- No build step required
- Access: http://home-server.tail7ea870.ts.net:3001

**If changes don't appear:**
```bash
docker restart tandem_frontend
```

### Port 3000 - Production
- Built/optimized static files
- Requires explicit promotion to update
- User-facing environment
- Access: http://home-server.tail7ea870.ts.net:3000

### Port 5000 - Backend
- Shared by both dev and prod frontends
- **No hot-reload** - requires restart for code changes
- Restart required for .env changes: `docker restart tandem_backend`
- Access: http://home-server.tail7ea870.ts.net:5000

**Quick backend restart:**
```bash
docker restart tandem_backend
```

## Important Notes

⚠️ **Both environments share the same database** - test data affects both dev and prod

⚠️ **Backend changes require restart** - Dev frontend auto-reloads, but backend needs `docker restart tandem_backend`

⚠️ **Promote updates prod only** - Promotion rebuilds and restarts the prod container on port 3000

## Restart Everything

To restart all containers:
```bash
docker-compose down
docker-compose up -d
```

Wait 10-15 seconds for services to be ready.

## Accessing from Phone

Via Tailscale network:
- Dev: http://home-server.tail7ea870.ts.net:3001
- Prod: http://home-server.tail7ea870.ts.net:3000
- Backend: http://home-server.tail7ea870.ts.net:5000

Installed as PWA on phone uses **port 3000** (production).
