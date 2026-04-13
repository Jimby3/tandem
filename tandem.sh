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
    echo "Starting Tandem (local app + Docker DB)..."
    cd "$PROJECT_ROOT"

    # Start DB container if not already running
    docker start tandem_db 2>/dev/null || docker-compose up -d

    free_port 3000

    pm2 delete tandem >/dev/null 2>&1 || true
    pm2 start ecosystem.config.cjs --only tandem
    pm2 save
    ;;
  stop)
    echo "Stopping Tandem..."
    cd "$PROJECT_ROOT"
    pm2 stop tandem
    docker-compose down
    ;;
  restart)
    echo "Restarting Tandem..."
    cd "$PROJECT_ROOT"
    free_port 3000
    pm2 restart tandem
    ;;
  logs)
    pm2 logs tandem
    ;;
  status)
    cd "$PROJECT_ROOT"
    pm2 list
    docker-compose ps
    ;;
  migrate)
    cd "$PROJECT_ROOT"
    npm run db:migrate
    ;;
  *)
    echo "Usage: ./tandem.sh {start|stop|restart|logs|status|migrate}"
    echo ""
    echo "Commands:"
    echo "  start     - Start Docker DB + local app (PM2)"
    echo "  stop      - Stop app and DB"
    echo "  restart   - Restart app (keeps DB running)"
    echo "  logs      - View app logs"
    echo "  status    - Show PM2 process status + DB container status"
    echo "  migrate   - Run pending DB migrations"
    exit 1
    ;;
esac
