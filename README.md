# LinguaVid

LinguaVid is a full-stack AI video localization platform that turns a source video into multilingual outputs using fully local AI models (Ollama, faster-whisper, Coqui XTTS), FastAPI/Celery backend processing, and React + Expo clients.

## Monorepo Layout

- `backend/` — FastAPI app, Celery worker, AI pipeline modules, Alembic migrations
- `apps/web/` — React + Vite web client
- `apps/mobile/` — Expo React Native app
- `shared/` — shared language/types package
- `scripts/` — setup and local dev scripts

## Quick Start

1. Ensure prerequisites are installed:
   - Python 3.11
   - Node.js 20+
   - Docker + Docker Compose
   - `ollama` CLI
2. Run setup:
   ```bash
   ./scripts/setup.sh
   ```
3. Start dev services:
   ```bash
   ./scripts/dev.sh
   ```

## Core Backend API

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `GET /api/v1/auth/me`
- `POST /api/v1/upload/init`
- `PUT /api/v1/upload/chunk`
- `POST /api/v1/upload/complete`
- `POST /api/v1/jobs`
- `GET /api/v1/jobs`
- `GET /api/v1/jobs/{id}`
- `DELETE /api/v1/jobs/{id}`
- `GET /api/v1/jobs/{id}/download`
- `WS /api/v1/ws/{job_id}?token={jwt}`

## Pipeline Stages

1. Normalize video with FFmpeg VideoToolbox.
2. Extract/transcribe audio with faster-whisper chunking.
3. Translate all segments concurrently through Ollama Mistral.
4. Synthesize localized voice with XTTS-v2.
5. Generate SRT/VTT/ASS subtitles with `pysubs2`.
6. Compose final video with dubbed audio and subtitle options.

## Notes

- This scaffold is production-oriented but still expected to be extended with:
  - richer UI polish/skeletons/toasts,
  - full chunk compose flow in object storage,
  - gTTS fallback implementation,
  - additional tests and CI config.
