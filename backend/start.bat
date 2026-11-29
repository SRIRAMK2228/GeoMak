@echo off
title Pro Desk Geomak - Python Backend Server
echo ============================================================
echo   PRO DESK GEOMAK - Enterprise Python & PostgreSQL Server
echo ============================================================
echo.

cd /d "%~dp0"

echo [1/3] Checking Python installation...
python --version
if errorlevel 1 (
    echo Error: Python is not installed or not in PATH.
    pause
    exit /b 1
)

echo.
echo [2/3] Installing/verifying requirements...
pip install -r requirements.txt
if errorlevel 1 (
    echo Warning: Encountered an issue installing packages.
)

echo.
echo [3/3] Initializing Database & Starting FastAPI Server...
python run.py

pause
