# BriefReady Phase 6 | Deployment guide

**Start here.** This is a local release for CodePulse 48. The target is a public Vercel frontend, a single Render Python web service, Render PostgreSQL and Adaption. Round 2 deadline supplied by the team is **1 January 2027, 10:00 AM IST**. No account, cloud resource, repository or live URL has been created for you.

## Deployment order

| Step | Action | Result to check before continuing |
| --- | --- | --- |
| 1 | Extract separately, transfer Phase 5 locally if desired, build and test | 0.6.0, database at 0004, prior work intact |
| 2 | Create an empty GitHub repository you control and push the reviewed index | main has backend, frontend, docs, scripts and render.yaml |
| 3 | Create a fresh Render Postgres instance | Available, correct region and private connection |
| 4 | Deploy the backend in closed bootstrap mode | Direct health returns ok and connected. Project endpoints return 503 |
| 5 | Set the real Render host in the frontend config, commit and push | Hosted build guard passes |
| 6 | Import frontend into Vercel | Landing page, static sample and proxied health work |
| 7 | Replace bootstrap on Render with the canonical public frontend origin | Public session and draft checks pass with AI disabled |
| 8 | Set the backend key privately and activate approved model usage | Settings discovers the model, then a consented test returns grounded findings |
| 9 | Run the public acceptance tests, collect version and evidence | Only verified results enter the Phase 7 handover |

Use the default platform HTTPS domains. Use one production hostname throughout. Stop at the first failure, follow [troubleshooting](troubleshooting.md) and repeat that check. Accounts, billing, repository access and live usage remain under your control. Check each plan before confirming. Do not enable upgrades or paid plans without permission.

## 1. Local Windows check

Stop both old server windows with Ctrl+C and Y if prompted. Close the old app tabs. Preserve the old ZIP, folder, cookie and browser profile. **Local upgrades only** use the following PowerShell 5.1 blocks with the standard Phase 5 SQLite location. For fresh installs or PostgreSQL use [Windows setup](windows-setup.md). These commands do not connect your laptop to the hosted database.

```powershell
node -v
npm.cmd -v
py -3.11 --version
git --version
$old = "$HOME\BriefReady-Phase5\BriefReady"
$dest = "$HOME\BriefReady-Phase6"
if (Test-Path $dest) { throw "Use a new folder. Keep previous copies." }
Expand-Archive -LiteralPath "$HOME\Downloads\BriefReady-Phase6.zip" -DestinationPath $dest -ErrorAction Stop
Set-Location "$dest\BriefReady"
Get-ChildItem -Name
```

Expect Node 24, Python 3.11, Git, backend, frontend, docs, scripts, README.md, render.yaml, upgrade.py and Start-BriefReady.cmd. A failed extraction must be resolved first. Install [Git for Windows](https://git-scm.com/downloads/win) if Git is absent and reopen the terminal.

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady"
$old = "$HOME\BriefReady-Phase5\BriefReady"
& "$old\backend\.venv\Scripts\python.exe" .\upgrade.py --source $old
if ($LASTEXITCODE -ne 0) { throw "Transfer failed. Stop here." }
Test-Path .\backend\briefready.db
```

Expect a private backup, verified project count, configuration transfer and True. Run the helper once. A nonempty target is refused. For a clean hosted install keep this database on your laptop.

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady\frontend"
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw "Install failed" }
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw "Build failed" }
npm.cmd run test:hosting
if ($LASTEXITCODE -ne 0) { throw "Configuration tests failed" }
Copy-Item .\package-lock.json .\node_modules\briefready.lock -Force
Set-Location ..\backend
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if ($LASTEXITCODE -ne 0) { throw "Installation failed" }
.\.venv\Scripts\python.exe -m pip check
if ($LASTEXITCODE -ne 0) { throw "Dependency check failed" }
Copy-Item .\requirements.txt .\.venv\requirements.lock -Force
.\.venv\Scripts\python.exe -m alembic upgrade head
if ($LASTEXITCODE -ne 0) { throw "Migration failed" }
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m alembic check
Remove-Item Env:BR_TEST_DATABASE_URL -ErrorAction SilentlyContinue
.\.venv\Scripts\python.exe -m pytest -q
if ($LASTEXITCODE -ne 0) { throw "Test failure. Stop here." }
```

Expect a Vite build, two configuration tests, no broken dependencies, 0004 (head), no pending schema operations and 209 backend tests. The test suite uses its own SQLite file by default. If a test fails share only the failing test name and sanitised error.

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady"
.\Start-BriefReady.cmd
```

Keep both server windows open. In the original profile check [saved projects](http://127.0.0.1:5173/app/projects), [proxied health](http://127.0.0.1:5173/api/v1/health) and [local API docs](http://127.0.0.1:8000/docs). Verify one old brief and approval. For a new installation expect an empty workspace. See [browser test instructions](testing.md). Later restarts need only the last block.

## 2. GitHub from Windows Command Prompt

Use [GitHub New repository](https://github.com/new). Choose an owner you control, an unused name and the visibility appropriate for the competition. Keep it private until sharing is authorised. Leave README, licence and .gitignore unchecked. Select **Create repository**, then copy the HTTPS clone URL. Do not put a password or token inside it. Choose a personal repository if required by the hosting plan.

Use **CMD**, not PowerShell, for the following blocks. Open a fresh Command Prompt. These commands assume a newly extracted project. If the first check displays an existing repository, inspect its root, current branch, remote and status first. Do not initialise inside an unrelated repository.

```bat
cd /d "%USERPROFILE%\BriefReady-Phase6\BriefReady"
git rev-parse --show-toplevel
```

For a clean folder, “not a git repository” is expected. Initialise only in that case.

```bat
git init -b main
git status
git add .
git status --short
git diff --cached --stat
py -3.11 scripts\check_staged.py
```

Expect source files and templates only. The scanner reads the Git index and prints filenames only. Check manually for private content and screenshots. A line-ending warning is different from a failed check. Do not continue on a secret warning. If the author identity is missing, use `git config user.name "YOUR NAME"` and `git config user.email "YOUR VERIFIED OR NOREPLY EMAIL"` with your own values.

```bat
git commit -m "Prepare BriefReady Phase 6 for hosted verification"
git branch -M main
git remote -v
```

Only if no origin is configured, enter the actual clone URL when prompted. The variable below is a placeholder filled interactively.

```bat
set /p REPO_URL=Paste the empty GitHub repository HTTPS URL and press Enter:
git remote add origin "%REPO_URL%"
git remote -v
git ls-remote origin
```

Complete the browser sign-in yourself if prompted. For a new empty remote expect no refs and no fatal message. If any refs appear, stop and reconcile the existing repository separately. For an existing matching remote skip adding it. Never force-push over work.

```bat
git push -u origin main
git status
git rev-parse --short HEAD
```

Expect upstream main, a clean working tree and a short commit ID. Open the repository and verify the files at the root. Only share its URL if authorised and the short commit ID. The initial Vercel placeholder is intentional. Create the backend before importing the frontend. [GitHub instructions](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github).

## Steps 3–9

Continue with [Postgres](postgresql-setup.md), [Render](render-deployment.md), [Vercel](vercel-deployment.md), [environment settings](environment-variables.md) and [production tests](production-testing.md). Review [costs](costs.md), [security](security-review.md), [rollback](backup-and-rollback.md) and [handover](phase7-handover.md). Do not submit the project until the team has verified the public journey.
