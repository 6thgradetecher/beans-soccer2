@echo off
cd /d "%~dp0"
node --version >nul 2>&1
if errorlevel 1 (
  echo To host matches, install Node.js 24. Opening the offline edition.
  start "" "Beans Soccer R1.html"
  pause
  exit /b
)
node launch.mjs
if errorlevel 1 pause
