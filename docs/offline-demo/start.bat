@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Artemis: RealHit - offline demo
echo URL: http://localhost:8080/
echo Keep this window open. Close it to stop.
echo.
where python >nul 2>nul
if errorlevel 1 (
  echo Python 3 is required. Install it from https://www.python.org/downloads/
  pause
  exit /b 1
)
start "" http://localhost:8080/
python -m http.server 8080 --bind 127.0.0.1
pause
