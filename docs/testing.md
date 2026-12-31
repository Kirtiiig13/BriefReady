# Phase 6 tests

See [results](phase6-implementation.md) for executed checks and [live verification](production-testing.md) for public steps. Keep your real workspace and database separate from test processes. A fresh installation of Node 24, Python 3.11 or 3.12 and the locked dependencies is sufficient for the standard checks.

## Repeat locally on Windows

After installation, run this in PowerShell. For backend tests, the default is a disposable SQLite file. Remove any test database override in this window first.

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady\backend"
$env:AI_ENABLED = "true"
Remove-Item Env:BR_TEST_DATABASE_URL -ErrorAction SilentlyContinue
.\.venv\Scripts\python.exe -m pip check
.\.venv\Scripts\python.exe -m pytest -q
```

For PostgreSQL use an empty disposable database and set `BR_TEST_DATABASE_URL` only in a dedicated test window. Never use the project database. The suite inserts and deletes synthetic records.

### Browser tests

Stop the normal services. Use three new windows. The test server needs its own database. The commands below set environment variables only for the current process and its children.

**Window 1 · isolated API**

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady\backend"
$env:APP_ENV = "test"
$env:AI_ENABLED = "true"
$env:DATABASE_URL = "sqlite:///./browser-$([guid]::NewGuid().ToString('N')).db"
$env:COOKIE_SECURE = "false"
$env:BR_TEST_AI = "1"
$env:BR_TEST_RECOVERY = "1"
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn tests.browser_recovery:app --host 127.0.0.1 --port 8000
```

**Window 2 · frontend preview**

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady\frontend"
npm.cmd run test:hosting
npm.cmd run build
npm.cmd run preview -- --port 5173
```

**Window 3 · Chromium**

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady\frontend"
$provider = Invoke-RestMethod http://127.0.0.1:5173/api/v1/ai/status
if ($provider.model -ne "test-fixture") { throw "Stop. Use the isolated fixture API." }
npx.cmd playwright install chromium
$env:BR_TEST_AI = "1"
$env:BR_TEST_RECOVERY = "1"
npm.cmd run test:e2e
```

Expect 33 successful browser tests. Do not access this test host using your normal project profile. Close all test windows after stopping the two servers. Reopen the normal app with the launcher in a new window.

## Checks left for the owner

Native Windows PowerShell and batch execution, the user's personal database and cookie, live Adaption or alternative-provider inference, actual provider billing and limits, production deployment, physical mobile hardware, Safari, Firefox, large-team load and live PostgreSQL backup restoration were not verified. No performance benchmark establishes a guaranteed frame rate. Use the manual guide before the hackathon demo.
