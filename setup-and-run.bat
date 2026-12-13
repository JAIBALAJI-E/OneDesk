@echo off
REM OneDesk: one-click setup for Windows. Double-click this file.
REM Needs only Node.js 18+. If MongoDB isn't installed, it runs in demo mode
REM with a temporary in-memory database (data resets when you close it).
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [x] Node.js was not found. Install the LTS version from https://nodejs.org and run this again.
  pause
  exit /b 1
)

REM Create server\.env with a random JWT secret on first run.
if not exist "server\.env" (
  echo [*] Creating server\.env ...
  node -e "const fs=require('fs');const s=require('crypto').randomBytes(48).toString('hex');fs.writeFileSync('server/.env',fs.readFileSync('server/.env.example','utf8').replace('replace-with-a-long-random-string',s))"
)

echo [*] Installing dependencies (first run takes a few minutes) ...
call npm run install:all || goto :fail

REM Use a real database if MongoDB is installed as a service or an Atlas URI is configured.
set "USE_REAL_DB="
sc query MongoDB >nul 2>nul && set "USE_REAL_DB=1"
findstr /c:"mongodb+srv://" "server\.env" >nul 2>nul && set "USE_REAL_DB=1"

start "" cmd /c "timeout /t 40 >nul && start http://localhost:5173"

if defined USE_REAL_DB (
  echo [*] MongoDB found. Loading demo data ...
  call npm run seed || goto :fail
  echo [*] Starting OneDesk at http://localhost:5173   (login: demo@onedesk.dev / demo1234^)
  echo     Press Ctrl+C in this window to stop.
  call npm run dev
) else (
  echo [*] MongoDB not installed - starting DEMO MODE with an in-memory database.
  echo     The first run downloads a temporary MongoDB (~100 MB^). Data resets when you stop it.
  echo [*] OneDesk will open at http://localhost:5173   (login: demo@onedesk.dev / demo1234^)
  echo     Press Ctrl+C in this window to stop.
  call npm run demo
)
goto :eof

:fail
echo [x] Something failed above. Scroll up for the error.
pause
exit /b 1
