# Deployment Workflow

## Runtime Setup

The app runs with local Node processes and a Dockerized database:

- **Port 3000 (Frontend):** Vite dev server (hot reload)
- **Port 5000 (Backend):** Node API (nodemon in dev)
- **Port 5432 (Database):** PostgreSQL in Docker (`tandem_db`)

## Workflow

1. Start with `./tandem.sh start`
2. Make code changes in the repo
3. Frontend updates via hot reload on localhost:3000
4. Backend updates via nodemon restart on localhost:5000
5. Git push when satisfied

## Important Notes

- Docker is used for the database only
- App processes run locally (PM2 or direct npm scripts)
- Test data in the shared DB affects all local app sessions

## Restart Everything

To restart app processes and DB:
```bash
./tandem.sh restart
docker restart tandem_db
```

Frontend: localhost:3000
Backend: localhost:5000
