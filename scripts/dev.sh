#!/bin/bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$ROOT_DIR/backend"
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000 &
BACKEND_PID=$!

celery -A celery_worker worker --loglevel=info &
CELERY_PID=$!

cd "$ROOT_DIR/apps/web"
npm run dev &
WEB_PID=$!

trap "kill $BACKEND_PID $CELERY_PID $WEB_PID" EXIT
wait
