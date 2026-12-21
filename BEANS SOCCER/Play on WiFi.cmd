@echo off
cd /d "%~dp0"
node launch.mjs --wifi
if errorlevel 1 pause
