@echo off
REM OneDesk: one-click setup for Windows. Double-click this file.
REM Needs Node.js 18+ and MongoDB running locally (or MONGO_URI in server\.env pointing at Atlas).
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [x] Node.js was not found. Install the LTS version from https://nodejs.org and run this again.
  pause
  exit /b 1
)

REM Move the two config files that couldn't be written remotely (only if they're still waiting).
if exist "..\onedesk-extras\ci.yml" (
  if not exist ".github\workflows" mkdir ".github\workflows"
  move /Y "..\onedesk-extras\ci.yml" ".github\workflows\ci.yml" >nul
)
if exist "..\onedesk-extras\extensions.json" (
  if not exist ".vscode" mkdir ".vscode"
  move /Y "..\onedesk-extras\extensions.json" ".vscode\extensions.json" >nul
)

REM Create server\.env with a random JWT secret on first run.
if not exist "server\.env" (
  echo [*] Creating server\.env ...
  node -e "const fs=require('fs');const s=require('crypto').randomBytes(48).toString('hex');fs.writeFileSync('server/.env',fs.readFileSync('server/.env.example','utf8').replace('replace-with-a-long-random-string',s))"
)

echo [*] Installing dependencies (first run takes a few minutes) ...
call npm run install:all || goto :fail

echo [*] Loading demo data into MongoDB ...
call npm run seed
if errorlevel 1 (
  echo [x] Could not reach MongoDB. Start MongoDB locally, or put an Atlas connection string in server\.env as MONGO_URI, then run this again.
  pause
  exit /b 1
)

echo.
echo [*] Starting OneDesk at http://localhost:5173   (login: demo@onedesk.dev / demo1234)
echo     Press Ctrl+C in this window to stop.
start "" http://localhost:5173
call npm run dev
goto :eof

:fail
echo [x] Something failed above. Scroll up for the error.
pause
exit /b 1
