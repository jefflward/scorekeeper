@echo off
rem Double-click to start Scorekeeper on Windows. Installs what it needs on first run.
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo Node.js is not installed.
    echo Download the LTS version from https://nodejs.org, install it, then double-click this file again.
    goto :fail
)

node -e "process.exit(parseInt(process.versions.node) >= 22 ? 0 : 1)"
if errorlevel 1 (
    echo Your Node.js is too old. You need version 22 or newer.
    echo Download the LTS version from https://nodejs.org, install it, then double-click this file again.
    goto :fail
)

if not exist node_modules (
    echo First run: installing dependencies. This can take a minute...
    call npm install
    if errorlevel 1 goto :fail
)

echo.
echo Starting. Leave this window open while you stream. Close it to stop.
echo OBS Browser source URL: http://localhost:4510/overlay
echo Control page:           http://localhost:4510/
echo.
call npm start

:fail
echo.
pause
exit /b 1
