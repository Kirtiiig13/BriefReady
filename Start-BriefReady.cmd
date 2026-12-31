@echo off
setlocal
title BriefReady - Phase 6 local setup
cd /d "%~dp0"
where node >nul 2>&1 || goto :node
where npm.cmd >nul 2>&1 || goto :node
node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit((major===20&&minor>=19)||(major===22&&minor>=12)||major>=23?0:1)" || goto :node
node -e "const net=require('net');for(const port of [5173,8000]){const server=net.createServer();server.on('error',()=>{console.error('Port '+port+' is unavailable. Stop the existing server with Ctrl+C first.');process.exitCode=1});server.listen(port,'127.0.0.1',()=>server.close())}" || goto :fail
cd backend
if exist ".venv\Scripts\python.exe" goto :packages
py -3.11 -m venv .venv 2>nul
if not exist ".venv\Scripts\python.exe" py -3.12 -m venv .venv 2>nul
if not exist ".venv\Scripts\python.exe" python -m venv .venv
if not exist ".venv\Scripts\python.exe" goto :python
:packages
.venv\Scripts\python.exe -c "import sys;sys.exit(0 if (3,11) <= sys.version_info[:2] <= (3,14) else 1)" || goto :python
if not exist ".env" copy /Y ".env.example" ".env" >nul
echo Live analysis requires a provider key in backend\.env. See README.md.
fc /b "requirements.txt" ".venv\requirements.lock" >nul 2>&1
if errorlevel 1 (
  .venv\Scripts\python.exe -m pip install -r requirements.txt || goto :fail
  copy /Y "requirements.txt" ".venv\requirements.lock" >nul
)
.venv\Scripts\python.exe -m alembic upgrade head || goto :fail
.venv\Scripts\python.exe -m alembic current || goto :fail
cd ..\frontend
if not exist ".env" copy /Y ".env.example" ".env" >nul
fc /b "package-lock.json" "node_modules\briefready.lock" >nul 2>&1
if errorlevel 1 goto :install
if exist "node_modules\@xyflow\react\package.json" if exist "node_modules\.bin\vite.cmd" goto :ready
:install
call npm.cmd ci || goto :npmfail
copy /Y "package-lock.json" "node_modules\briefready.lock" >nul
:ready
cd ..
start "BriefReady - API" /D "%CD%\backend" "%CD%\backend\.venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000
cd frontend
echo Keep private review links on this laptop. Do not clear browser cookies.
echo Keep both windows open. Press Ctrl+C in each to stop.
call npm.cmd run dev -- --open
if errorlevel 1 goto :fail
exit /b 0
:npmfail
echo If Windows reported EPERM, stop all BriefReady Vite windows before retrying.
goto :fail
:node
echo Install Node.js 24 LTS with npm, then reopen this launcher.
goto :fail
:python
echo Install Python 3.11 or 3.12 with the Python launcher and add Python to PATH.
:fail
echo Check the message above and README.md for manual setup.
pause
exit /b 1
