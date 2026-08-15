#!/bin/bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

export PATH="$PATH:/Applications/Docker.app/Contents/Resources/bin"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is required. Install Docker Desktop, then re-run."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Starting Docker Desktop..."
  open -a Docker 2>/dev/null || true
  for _ in $(seq 1 40); do
    if docker info >/dev/null 2>&1; then
      break
    fi
    sleep 2
  done
fi

if ! docker info >/dev/null 2>&1; then
  echo "Docker is not running. Start Docker Desktop and retry."
  exit 1
fi

if [ ! -f backend/.env ]; then
  cp backend/.env.example backend/.env
  echo "Created backend/.env from backend/.env.example"
fi

if [ ! -f deploy/.env ]; then
  cp deploy/env.example deploy/.env
  echo "Created deploy/.env from deploy/env.example — change JWT_SECRET before a public deploy."
fi

echo "Building and starting production stack..."
docker compose -f docker-compose.prod.yml --env-file deploy/.env up -d --build

HOST_PORT="$(grep -E '^HOST_PORT=' deploy/.env | cut -d= -f2- || true)"
HOST_PORT="${HOST_PORT:-8080}"

echo
echo "Voice Versa is up."
echo "  App:    http://127.0.0.1:${HOST_PORT}/"
echo "  Health: http://127.0.0.1:${HOST_PORT}/health"
echo "  Demo:   demo@voxshift.app / demo1234"
echo
echo "Stop with: docker compose -f docker-compose.prod.yml --env-file deploy/.env down"
