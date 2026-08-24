#!/bin/bash
set -euo pipefail
cd /app
alembic upgrade head
celery -A celery_worker worker --loglevel=info --concurrency=1 &
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
