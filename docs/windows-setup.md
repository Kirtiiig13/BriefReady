# BriefReady Phase 6 on Windows

Use Windows PowerShell 5.1. Choose **B** to retain your Phase 5 work. Choose **A** for an empty, independent database. Run each code block in order within the chosen route. Only copy the commands. The expected results below each block are explanations.

The app uses an anonymous browser cookie. Before upgrading, confirm you can see your saved projects in your original browser profile at [BriefReady](http://127.0.0.1:5173/). Keep that profile and hostname. A database backup does not recover a missing cookie. Do not clear browser data or send anyone a cookie. Use a different browser profile for a fresh installation so that an empty database cannot replace your old workspace cookie.

## 1. Stop both old servers and check the machine

In the Vite and Uvicorn windows press **Ctrl+C**. If Windows asks to terminate the batch job, press **Y**, then Enter. Close the old BriefReady tabs after saving your work. Open a new PowerShell window.

```powershell
node -v
npm.cmd -v
py -3.11 --version
Get-NetTCPConnection -State Listen -LocalPort 5173,8000 -ErrorAction SilentlyContinue
```

Your reported Node 24.14.0, npm 11.9.0 and Python 3.11.9 are suitable. The final command should print no listeners. A row indicates a busy port. Stop its server in the correct terminal. You need neither Administrator privileges nor a PowerShell execution policy change.

## 2. Extract to a new location for either route

Download `BriefReady-Phase6.zip` to Downloads. Do not extract it over your current working project.

```powershell
$old = "$HOME\BriefReady-Phase5\BriefReady"
$release = "$HOME\BriefReady-Phase6"
$root = "$release\BriefReady"
$zip = "$HOME\Downloads\BriefReady-Phase6.zip"
if (-not (Test-Path -LiteralPath $zip)) { throw "Check the ZIP filename in Downloads." }
if (Test-Path -LiteralPath $release) { throw "Use a new extraction folder. Keep the existing one." }
Expand-Archive -LiteralPath $zip -DestinationPath $release
Set-Location $root
Get-ChildItem -Name
```

Expect `backend`, `frontend`, `docs`, `README.md`, `upgrade.py` and `Start-BriefReady.cmd`. A restart after installation uses step 5 only.

## 3B. Upgrade your existing installation

Keep both old servers stopped. Confirm the private settings exist and check the current migration without printing secrets.

```powershell
Test-Path "$old\backend\.env"
Test-Path "$old\frontend\.env"
Set-Location "$old\backend"
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -c "from app.core.config import settings; from sqlalchemy.engine import make_url; print(make_url(settings.database_url).get_backend_name())"
Set-Location $root
```

Expect two `True` values, `0004 (head)` under the old backend and either `sqlite` or `postgresql`. Follow **one** of the next substeps. A configured shell override of `DATABASE_URL` needs review first. The helper refuses to guess.

### B1. SQLite on the existing laptop

For `DATABASE_URL=sqlite:///./briefready.db` use the existing Phase 5 Python executable once to read the configuration and make a consistent backup.

```powershell
Set-Location $root
& "$old\backend\.venv\Scripts\python.exe" .\upgrade.py --source $old
if ($LASTEXITCODE -ne 0) { throw "Transfer stopped. Read the message before continuing." }
Test-Path .\backend\briefready.db
```

Expect a private backup folder beside the old source, a verified project count across workspaces, a configuration transfer message and `True`. Check that the count makes sense. The helper makes a source archive without runtime directories and private .env files, uses SQLite's backup API twice, checks integrity and foreign keys, copies both environment files privately and refuses to replace a configured destination. The old folder, its .env files and its database stay in place. Keep the backup local. Preserve any local code edits separately if you wish to port them. **Skip 3A and B2. Go to step 4.**

For a custom SQLite location the helper stops. Locate the actual file using your private settings. With both servers stopped, make a separate private copy of the source directory and the database using SQLite backup. These commands accept an absolute path and keep the new store at the standard location.

```powershell
$sourceDb = Read-Host "Absolute path of your existing SQLite file"
if (-not (Test-Path -LiteralPath $sourceDb -PathType Leaf)) { throw "SQLite file not found" }
$archive = "$HOME\BriefReady-Private-$(Get-Date -Format yyyyMMdd-HHmmss)"
New-Item -ItemType Directory -Path $archive -ErrorAction Stop
robocopy.exe $old "$archive\source" /E /XD .venv node_modules .git dist __pycache__ /XF *.db* *.sqlite*
if ($LASTEXITCODE -ge 8) { throw "Source backup failed" }
if (Test-Path "$root\backend\briefready.db") { throw "Destination already exists" }
py -3.11 -c "import sqlite3,sys,pathlib; a=sqlite3.connect(pathlib.Path(sys.argv[1]).resolve().as_uri()+'?mode=ro',uri=True); b=sqlite3.connect(sys.argv[2]); a.backup(b); print(b.execute('PRAGMA integrity_check').fetchone()); print(b.execute('SELECT version_num FROM alembic_version').fetchone()); b.close(); a.close()" $sourceDb "$archive\briefready.db"
```

Only proceed if SQLite reports `ok` and `0004`. Your private source backup contains configuration files. Never share it.

```powershell
Copy-Item "$archive\briefready.db" "$root\backend\briefready.db"
Copy-Item "$old\backend\.env" "$root\backend\.env"
Copy-Item "$old\frontend\.env" "$root\frontend\.env"
notepad.exe "$root\backend\.env"
```

In Notepad change the active database entry to `DATABASE_URL=sqlite:///./briefready.db`, save and close. Go to step 4.

### B2. Existing PostgreSQL only

Use your current PostgreSQL tools and connection details. Use the directory that actually contains pg_dump.exe, for example `C:\Program Files\PostgreSQL\17\bin`. PostgreSQL is optional. This route upgrades the configured database in place. Keep Phase 5 stopped. Use a private test copy if you want a separate server database.

```powershell
$pg = Read-Host "Full PostgreSQL bin directory"
$dbHost = Read-Host "Database host"
$dbPort = Read-Host "Database port"
$dbUser = Read-Host "Database user"
$dbName = Read-Host "Database name"
$dump = "$HOME\BriefReady-$(Get-Date -Format yyyyMMdd-HHmmss).dump"
& "$pg\pg_dump.exe" -h $dbHost -p $dbPort -U $dbUser -W -Fc -f $dump $dbName
if ($LASTEXITCODE -ne 0) { throw "Backup failed" }
& "$pg\pg_restore.exe" --list $dump
if ($LASTEXITCODE -ne 0) { throw "Cannot read backup" }
```

Enter the password only at the interactive prompt. Confirm the archive lists the right database, projects and analysis tables, including table data. The helper checks the archive signature and copies the backup. It cannot verify which server the dump came from. For valuable data, test a restore into a separate empty database first.

```powershell
Set-Location $root
& "$old\backend\.venv\Scripts\python.exe" .\upgrade.py --source $old --pg-backup $dump
if ($LASTEXITCODE -ne 0) { throw "Transfer stopped" }
```

Expect a backup folder and confirmation of configuration transfer. Continue with step 4.

## 3A. Fresh installation only

Skip this section if you used 3B. Use a separate browser profile. From the freshly extracted folder run the following.

```powershell
Set-Location $root
if ((Test-Path .\backend\.env) -or (Test-Path .\frontend\.env)) { throw "Already configured" }
Copy-Item .\backend\.env.example .\backend\.env
Copy-Item .\frontend\.env.example .\frontend\.env
notepad.exe .\backend\.env
```

Keep the default SQLite line. Using Notepad, copy only the relevant provider lines from your old private backend configuration, including `AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY` and `AI_BASE_URL`. Replace existing lines instead of duplicating them. Save and close. Leave the frontend .env as supplied. Environment entries go in Notepad. Never type an API key into PowerShell, frontend code or chat. The sample, project editor and dashboard can run without a key. Live analysis needs an authorised provider.

If you specifically want a fresh local PostgreSQL database, use the installed SQL Shell as an authorised administrator. Run `CREATE ROLE briefready LOGIN;`, then `\password briefready`, then `CREATE DATABASE briefready OWNER briefready;`. Set the backend `DATABASE_URL` using the commented psycopg example and your URL-encoded password in Notepad. Leave one active database line. Do this only for an empty installation.

## 4. Install, verify and migrate

Either use the launcher in step 5 directly, which installs dependencies and applies migrations, or perform this full manual verification once. These commands assume the default extraction path.

### Frontend dependencies and build

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady\frontend"
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw "Dependency install failed" }
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Build failed" }
npm.cmd run test:hosting
if ($LASTEXITCODE -ne 0) { throw "Build failed" }
Copy-Item .\package-lock.json .\node_modules\briefready.lock -Force
```

Expect version 0.6.0, `tsc --noEmit` and a successful Vite build. The final command records a successful install for the launcher. Expect two hosting-configuration tests to pass. Avoid running npm ci while the frontend is open. The hosted build guard needs the real public Render host. The regular build and local launcher do not.

### Backend dependencies and migration

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady\backend"
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if ($LASTEXITCODE -ne 0) { throw "Backend install failed" }
.\.venv\Scripts\python.exe -m pip check
if ($LASTEXITCODE -ne 0) { throw "Resolve dependencies first" }
Copy-Item .\requirements.txt .\.venv\requirements.lock -Force
.\.venv\Scripts\python.exe -m alembic current
```

Expect `No broken requirements found`. An upgrade should show `0004` before migration. A fresh SQLite database has no revision yet. If upgrading and nothing is listed, stop and check the new .env, working directory and database copy.

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
if ($LASTEXITCODE -ne 0) { throw "Migration stopped" }
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m alembic check
```

Expect `0004 (head)` and `No new upgrade operations detected.` Phases 4, 5 and 6 share revision 0004. The migration command leaves an up-to-date database at this revision. Do not delete the database, run `alembic stamp` or downgrade a working copy.

## 5. Start the app

**Launcher** for first start after configuration or future restarts. The launcher creates missing environments, installs changed locks, upgrades the schema and starts both services. If an upgrade is planned, complete 3B before running it. It does not handle backups.

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady"
.\Start-BriefReady.cmd
```

Expect a separate API window, `0004 (head)` and a Vite URL. Keep both windows open. If the browser opened before the API was ready, reload once the backend announces startup. Do not run the manual servers simultaneously.

**CMD alternative** if using Command Prompt instead of PowerShell, after extraction and configuration only. The .cmd launcher works from either shell. Run only one launcher.

```bat
cd /d "%USERPROFILE%\BriefReady-Phase6\BriefReady"
Start-BriefReady.cmd
```

**Manual backend** in PowerShell window 1, after step 4.

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady\backend"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Expect `Application startup complete` and a listening server on port 8000.

**Manual frontend** in PowerShell window 2.

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady\frontend"
npm.cmd run dev
```

Expect a local Vite URL on port 5173. Open [the app](http://127.0.0.1:5173/) in the intended profile. Open [My Projects](http://127.0.0.1:5173/app/projects) and check your previous titles before adding data. Open your existing project, **View analysis history**, the correct completed version, then **Project Intelligence**. Check the readiness dial and four tool groups. Press Ctrl+K, type DealReady and press Enter. Compare a saved assessment, a prior brief and any approved scope with Phase 5. An unsaved score on the dashboard can be absent.

## 6. Verify health and provider

Open a separate window while both servers run.

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/v1/health
Invoke-RestMethod http://127.0.0.1:5173/api/v1/health
Invoke-RestMethod http://127.0.0.1:8000/api/v1/ai/status
Start-Process "http://127.0.0.1:8000/docs"
```

Both health requests should report `ok` and `connected`. The status check reports the configured model and whether a key is present. Swagger should show 0.6.0 and **Project Intelligence**, **Scope controls** and **Client review**. In the web app use **Settings → Check AI connection** to request the model catalogue. A listed model confirms discovery. Only running the analysis verifies inference. Review provider permission and possible charges before sending project data.

## 7. Test MutualLock on one laptop

Keep your original profile open at [127.0.0.1 on port 5173](http://127.0.0.1:5173/). The API listens at [127.0.0.1 on port 8000](http://127.0.0.1:8000/). Its bare root normally returns 404. Use [health](http://127.0.0.1:8000/api/v1/health), [Swagger](http://127.0.0.1:8000/docs) and [provider status](http://127.0.0.1:8000/api/v1/ai/status).

1. On a test project with a completed analysis, open **Project Intelligence → Agree & manage → ScopeDNA**. Fill the name and description, review shared sections, check the box and save.
2. In MutualLock, inspect the frozen text. Enter the freelancer name and explicitly approve. Generate a link and copy it immediately.
3. In Chrome or Edge press **Ctrl+Shift+N** on the same laptop. Paste the full private link including its fragment. Expect one scope version and a response form. The app clears the fragment from the address bar. Refreshing requires reopening the original link.
4. Enter the client's test name, choose **Approve scope**, tick the version acknowledgement and submit. Back in the original window click **Refresh status**. Both approvals should appear on the same version.
5. Export the approved PDF and Markdown from MutualLock. The main Project brief tab still exports working drafts.

A localhost link works only on this laptop. A remote client cannot reach it before an authorised public deployment. Do not expose the local development ports. This workflow records possession of a link and self-reported names.

## 8. Troubleshooting and recovery

| Symptom | What to do |
| --- | --- |
| `{"detail":"Not Found"}` at port 8000 | The backend root has no page. Open port 5173 for the product, port 8000 with `/docs` or `/api/v1/health` for the API. |
| `EPERM` or locked lightningcss | Stop old and new Vite windows using Ctrl+C. Check port 5173. Close editors using the project, or restart Windows and repeat the frontend install before launching. |
| Port 8000 or 5173 unavailable | Find the old server with the step 1 command, stop that instance, then use only one startup method. |
| `@layer base` or inherited Tailwind warning | Confirm `frontend\postcss.config.cjs` exists unchanged in the extracted folder. Use `npm.cmd ci` with servers stopped. The config is a JavaScript file. Do not paste its contents as a command. |
| Empty project list | Stop editing. Verify the profile, cookie, exact 127.0.0.1 hostname, active database and migration count. Do not clear cookies or copy another person's token. An expired or lost cookie cannot be recovered by this build. |
| Helper says already configured | It protects existing files. If transfer already succeeded, continue with step 4. If you launched an empty copy first, use a different empty extraction folder. |
| Key missing, model absent, 401 or 403 | Inspect only backend .env locally. Check entitlement, model and provider, restart the API and repeat Settings. Never send the raw file. |
| Timeout, 429 or incomplete response | Wait before retrying. Check quota. Existing .env values are preserved. In Notepad, consider `AI_TIMEOUT_SECONDS=120` and `AI_RUN_TIMEOUT_SECONDS=300`. Check `AI_STRESS_TIMEOUT_SECONDS` and `AI_SIMULATION_TIMEOUT_SECONDS`, which default to 240 seconds. Restart the backend. Open the failed change from Project Intelligence history and use **Retry simulation**. Review the saved inputs before confirming. Retry only the failed tool. A retry may consume credits. |
| Outdated snapshot or 409 | Reload, check the latest saved version and answers, then reassess the affected tool. After applying a new request run core analysis on the new version. |
| SQLite rollback | Stop both Phase 6 windows. The original Phase 5 directory still has its original database. Start that installation separately in the same browser profile. Changes made in Phase 6 stay in its separate copy. |
| PostgreSQL rollback | Preserve the modified server and restore the verified archive into a new empty database. Point the old installation there. Keep both copies at revision 0004. Do not downgrade the schema. |

If something fails, send the step number, redacted terminal error and the affected screen. Never include .env contents, cookies, private client details or credentials.
