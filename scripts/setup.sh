#!/bin/bash
set -euo pipefail

echo "[1/7] Starting infra services"
docker compose -f docker-compose.dev.yml up -d

echo "[2/7] Installing backend dependencies"
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt

if [ ! -f ".env" ]; then
  cp .env.example .env
fi

echo "[3/7] Running migrations"
alembic upgrade head
cd ..

echo "[4/7] Installing web dependencies"
cd apps/web
npm install
if [ ! -f ".env" ]; then
  cp .env.example .env
fi
cd ../..

echo "[5/7] Installing mobile dependencies"
cd apps/mobile
npm install
cd ../..

echo "[6/7] Pulling Ollama models"
ollama pull mistral:latest
ollama pull llava:latest

echo "[7/7] Setup complete. Run ./scripts/dev.sh"
