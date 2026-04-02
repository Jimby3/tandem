#!/bin/bash
# Quick rebuild script for Tandem containers

set -e

cd "$(dirname "$0")/.."

SERVICE="${1:-backend}"

echo "🔨 Rebuilding $SERVICE..."

case "$SERVICE" in
  backend)
    docker-compose up -d --build backend
    echo "✅ Backend rebuilt and running"
    ;;
  frontend)
    docker-compose up -d --build frontend
    echo "✅ Frontend (dev) rebuilt and running"
    ;;
  prod)
    docker-compose up -d --build frontend-prod
    echo "✅ Frontend (prod) rebuilt and running"
    ;;
  all)
    docker-compose up -d --build
    echo "✅ All services rebuilt and running"
    ;;
  *)
    echo "Usage: $0 [backend|frontend|prod|all]"
    echo "  backend  - Rebuild backend (port 5000)"
    echo "  frontend - Rebuild dev frontend (port 3001)"
    echo "  prod     - Rebuild prod frontend (port 3000)"
    echo "  all      - Rebuild everything"
    exit 1
    ;;
esac
