#!/bin/bash
# Tandem process manager helper

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "$0")" && pwd)"

free_port() {
  local port="$1"
  local pids
  pids="$(lsof -ti tcp:"$port" || true)"
  if [ -z "$pids" ]; then
    return 0
  fi

  echo "Freeing port $port (PID(s): $pids)..."
  for pid in $pids; do
    kill "$pid" 2>/dev/null || true
  done

  sleep 1

  pids="$(lsof -ti tcp:"$port" || true)"
  if [ -n "$pids" ]; then
    echo "Port $port still in use, forcing stop for PID(s): $pids"
    for pid in $pids; do
      kill -9 "$pid" 2>/dev/null || true
    done
  fi
}

case "$1" in
  start)
    echo "Starting Tandem (local backend + frontend, Docker DB)..."
    cd "$PROJECT_ROOT"
    docker-compose up -d  # Start PostgreSQL container

    # Avoid EADDRINUSE when stale processes are holding dev ports.
    free_port 3000
    free_port 5000

    # Ensure clean PM2 state before (re)starting.
    pm2 delete tandem-backend tandem-frontend >/dev/null 2>&1 || true
    pm2 start ecosystem.config.cjs --only tandem-backend,tandem-frontend
    pm2 save
    ;;
  stop)
    echo "Stopping Tandem..."
    cd "$PROJECT_ROOT"
    pm2 stop all
    docker-compose down  # Stop PostgreSQL container
    ;;
  restart)
    echo "Restarting Tandem..."
    cd "$PROJECT_ROOT"
    free_port 3000
    free_port 5000
    pm2 restart tandem-backend tandem-frontend
    ;;
  logs)
    pm2 logs
    ;;
  status)
    cd "$PROJECT_ROOT"
    pm2 list
    docker-compose ps
    ;;
  backend)
    pm2 logs tandem-backend
    ;;
  frontend)
    pm2 logs tandem-frontend
    ;;
  *)
    echo "Usage: ./tandem.sh {start|stop|restart|logs|status|backend|frontend}"
    echo ""
    echo "Commands:"
    echo "  start     - Start Docker DB + local backend/frontend (PM2)"
    echo "  stop      - Stop backend/frontend and DB"
    echo "  restart   - Restart backend and frontend (keeps DB running)"
    echo "  logs      - View all logs"
    echo "  status    - Show PM2 process status + DB container status"
    echo "  backend   - View backend logs only"
    echo "  frontend  - View frontend logs only"
    exit 1
    ;;
esac
