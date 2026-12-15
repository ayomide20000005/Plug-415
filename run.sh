#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

if [ ! -x ".venv/bin/python" ]; then
  echo "[Plug415] Creating Python virtual environment..."
  python3 -m venv .venv
  .venv/bin/pip install -r backend/requirements.txt
fi

if [ ! -f ".env" ]; then
  echo "[Plug415] Generating .env with secure SECRET_KEY..."
  .venv/bin/python scripts/generate_secret.py --write-env
fi

if [ ! -f "frontend/dist/index.html" ]; then
  echo "[Plug415] Building frontend bundle for LAN serving..."
  (cd frontend && [ -d node_modules ] || npm install; npm run build)
fi

echo "[Plug415] Initializing database..."
.venv/bin/python scripts/init_db.py

export PYTHONPATH="$SCRIPT_DIR/backend"
echo ""
echo "[Plug415] Starting FastAPI server on 0.0.0.0:8000 (Ctrl+C to stop)..."
echo ""
exec .venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
