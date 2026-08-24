# Voice Versa

Voice Versa is an AI video localization app. Upload a spoken video, pick a target language, and get dubbed audio plus subtitles through a local pipeline (Whisper → translation → TTS → FFmpeg).

This project is meant to be run **on your machine**. Cloud deploys are optional and not required.

## Monorepo

- `backend/` — FastAPI, Celery worker, localization pipeline
- `apps/web/` — React + Vite dashboard
- `apps/mobile/` — Expo app
- `shared/` — shared language list and types
- `scripts/` — local setup helpers

## Local run

### Prerequisites

- Python 3.11
- Node.js 20+
- Docker Desktop (Postgres, Redis, MinIO only)

Ollama is optional. Normal localize jobs use Google Translate + Google TTS when `TTS_PREFER_GOOGLE=true`.

### First-time setup

```bash
docker compose -f docker-compose.dev.yml up -d
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
cd ../apps/web
npm install
cp .env.example .env
```

### Every day (three terminals)

1. Infra (if Docker is not already up):

```bash
docker compose -f docker-compose.dev.yml up -d
```

2. API:

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

3. Celery worker (jobs will sit on Translating without this):

```bash
cd backend
source .venv/bin/activate
celery -A celery_worker worker --loglevel=info --concurrency=1
```

4. Web:

```bash
cd apps/web
npm run dev -- --host 127.0.0.1 --port 5173
```

Open http://127.0.0.1:5173/

Demo login: `demo@voxshift.app` / `demo1234`

## Pipeline

1. Normalize media with FFmpeg
2. Transcribe speech with faster-whisper
3. Translate segments (Google Translate, cached)
4. Synthesize dubbed audio (Google TTS by default)
5. Burn subtitles and mux the final MP4 into MinIO

Failed jobs can be retried from the job detail page. Queued or processing jobs can be cancelled.

## Production notes

Set `ENVIRONMENT=production`, `DEMO_MODE=false`, and licensed translation keys (`DEEPL_API_KEY` or `GOOGLE_TRANSLATE_API_KEY`). Production uses software H.264 encode, signed media URLs, refresh tokens, plan quotas, and does not seed the demo login.

Run `alembic upgrade head` after pull to add glossaries, webhooks, refresh tokens, and usage columns.

## API

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `GET /api/v1/auth/me`
- `GET /api/v1/auth/export`
- `DELETE /api/v1/auth/me`
- `GET /api/v1/public/config`
- `POST /api/v1/jobs`
- `GET /api/v1/jobs/{id}/segments`
- `PUT /api/v1/jobs/{id}/segments`
- `POST /api/v1/jobs/{id}/rerender`
- `GET /api/v1/glossaries`
- `GET /api/v1/webhooks`
- `GET /ready`
