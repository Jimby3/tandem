#!/bin/bash
# Tandem process manager helper

case "$1" in
  start)
    echo "Starting Tandem (backend + frontend)..."
    docker-compose up -d  # Start database
    pm2 start ecosystem.config.cjs
    pm2 save
    ;;
  stop)
    echo "Stopping Tandem..."
    pm2 stop all
    docker-compose down
    ;;
  restart)
    echo "Restarting Tandem..."
    pm2 restart all
    ;;
  logs)
    pm2 logs
    ;;
  status)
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
    echo "  start     - Start database, backend, and frontend"
    echo "  stop      - Stop everything"
    echo "  restart   - Restart backend and frontend (keeps DB running)"
    echo "  logs      - View all logs"
    echo "  status    - Show process status"
    echo "  backend   - View backend logs only"
    echo "  frontend  - View frontend logs only"
    exit 1
    ;;
esac
