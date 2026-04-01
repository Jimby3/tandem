# Deployment Workflow

## Development & Production Setup

The app runs on two ports with a shared database:

- **Port 3001 (Dev):** Frontend container (npm start, hot reload capable)
- **Port 3000 (Prod):** Containerized frontend (built, static)
- **Port 5000 (Backend):** Shared backend for both
- **Database:** Shared PostgreSQL for both environments

## Workflow

1. Make code changes in the repo
2. Changes trigger hot reload on localhost:3001 (dev)
3. Test on localhost:3001 (development environment)
4. When ready, click **"🚀 Promote to Prod"** button in the dev app
5. This rebuilds and restarts the prod container on localhost:3000
6. Test on localhost:3000 (production-like environment)
7. Git push when satisfied

## Important Notes

- Both environments share the same database — test data affects both
- Dev changes auto-reload when you edit files
- Prod requires explicit promotion; it doesn't auto-update
- The promote button is in the dev app (localhost:3001) only
- After promotion, wait 5-10 seconds for the container to be ready

## Restart Everything

To restart all containers:
```bash
docker-compose down
docker-compose up -d
```

Dev frontend: localhost:3001
Prod frontend: localhost:3000
Backend: localhost:5000
