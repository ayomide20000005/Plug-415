@echo off
setlocal EnableDelayedExpansion
title Plug415 - LAN Campus Merchandise Marketplace

cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo [Plug415] Creating Python virtual environment...
    python -m venv .venv
    .venv\Scripts\pip.exe install -r backend\requirements.txt
) else (
    .venv\Scripts\python.exe -c "import zeroconf" >nul 2>&1
    if errorlevel 1 (
        echo [Plug415] Installing missing Python dependencies ^(zeroconf^)...
        .venv\Scripts\pip.exe install -r backend\requirements.txt
    )
)

if not exist ".env" (
    echo [Plug415] Generating .env with secure SECRET_KEY...
    .venv\Scripts\python.exe scripts\generate_secret.py --write-env
)

if not exist "frontend\dist\index.html" (
    echo [Plug415] Building frontend bundle for LAN serving...
    pushd frontend
    if not exist "node_modules" call npm install
    call npm run build
    popd
)

echo [Plug415] Initializing database...
.venv\Scripts\python.exe scripts\init_db.py

set PYTHONPATH=%~dp0backend
echo.
echo [Plug415] Starting FastAPI + mDNS ^(plug415.local^) on 0.0.0.0:8000 ^(Ctrl+C to stop^)...
echo.
.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
