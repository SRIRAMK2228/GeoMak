@echo off
title Pro Desk Geomak - Full-Stack Launcher
echo ============================================================
echo   PRO DESK GEOMAK - Full-Stack Application Launcher
echo   Python FastAPI (Backend) + PostgreSQL + React (Frontend)
echo ============================================================
echo.

cd /d "%~dp0"

echo [1/3] Checking and attempting to start PostgreSQL Windows Service...
sc query postgresql-x64-17 >nul 2>&1 && net start postgresql-x64-17 >nul 2>&1
sc query postgresql-x64-16 >nul 2>&1 && net start postgresql-x64-16 >nul 2>&1
sc query postgresql-x64-15 >nul 2>&1 && net start postgresql-x64-15 >nul 2>&1
sc query postgresql-x64-14 >nul 2>&1 && net start postgresql-x64-14 >nul 2>&1

echo [2/3] Starting Python Backend Server in new window...
start "Pro Desk Geomak - Python Backend" cmd /k "cd backend && python run.py"

echo.
echo [3/3] Starting React Frontend Vite Server...
npm run dev

pause
