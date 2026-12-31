# BriefReady · AI Project Preflight

**Phase 6 · v0.6.0 · CodePulse 48**

Understand what the client hasn't said yet. Turn a rough request into evidence, questions, a brief and a version both parties can review. Check proposed changes against the approved text before committing.

![Landing page with an interactive preflight folder](docs/screenshots/landing.png)

## Phase 6 deployment

**[Start with the deployment guide](docs/deployment-guide.md)** for the Windows checks, GitHub commands and gated rollout. This archive has been verified locally. No public resources have been provisioned.

1. Run locally and preserve the prior workspace. Upload source only after a staged-file review.
2. Create a fresh [PostgreSQL database](docs/postgresql-setup.md). Configure [Render](docs/render-deployment.md) in closed mode. Check health.
3. Set the real Render hostname using [the Vercel guide](docs/vercel-deployment.md) before importing the frontend. The hosted build blocks the reserved destination. The normal local build works immediately.
4. Allow only the canonical frontend origin, verify writes and isolation, then enable AI privately if authorised. Run the [12 acceptance tests](docs/production-testing.md).

[Configuration](docs/environment-variables.md) · [Costs](docs/costs.md) · [Security](docs/security-review.md) · [Rollback](docs/backup-and-rollback.md) · [Troubleshooting](docs/troubleshooting.md)

## Start on Windows

Use Windows PowerShell 5.1, Node.js 24 with npm and Python 3.11 or 3.12 with the Python launcher. The first installation needs network access for dependencies. SQLite is included with Python. A provider key is optional for the example, dashboard and draft editor. Use [the full Windows guide](docs/windows-setup.md) for expected output after each block, CMD, PostgreSQL, manual server commands, rollback and troubleshooting.

**If upgrading, stop the Phase 5 backend and frontend using Ctrl+C.** Keep the existing browser profile and cookie. Do not run the new launcher before the transfer. Save the ZIP in Downloads and choose a new extraction folder.

```powershell
$zip = "$HOME\Downloads\BriefReady-Phase6.zip"
$release = "$HOME\BriefReady-Phase6"
if (Test-Path -LiteralPath $release) { throw "Select an empty destination" }
Expand-Archive -LiteralPath $zip -DestinationPath $release -ErrorAction Stop
Set-Location "$release\BriefReady"
```

**Upgrade from Phase 5 with standard SQLite.** Run this once from the extracted root. It creates a private backup, verifies the copy and preserves the two private configuration files. Check the reported number of projects. If it fails, stop here and check [step 3B](docs/windows-setup.md). Use the PostgreSQL instructions there for an existing PostgreSQL server.

```powershell
$old = "$HOME\BriefReady-Phase5\BriefReady"
& "$old\backend\.venv\Scripts\python.exe" .\upgrade.py --source $old
if ($LASTEXITCODE -ne 0) { throw "Transfer stopped" }
```

**Fresh installation.** Skip the transfer. Use a separate browser profile to protect the old cookie. The launcher creates missing .env files with safe local defaults. For live inference, edit only `backend\.env` privately using [provider setup](docs/ai-provider-setup.md) and restart the API. Never put secrets into frontend variables.

**Start or restart** after the appropriate route above.

```powershell
Set-Location "$HOME\BriefReady-Phase6\BriefReady"
.\Start-BriefReady.cmd
```

The launcher installs missing dependencies, applies Alembic head `0004`, starts the API in its own window and opens Vite. Keep both windows open. Visit [BriefReady](http://127.0.0.1:5173/), [the workspace](http://127.0.0.1:5173/app), [health](http://127.0.0.1:8000/api/v1/health) or [Swagger](http://127.0.0.1:8000/docs). Stop both servers with Ctrl+C. Future restarts only need the last block.

## First visit

- On the landing page select **Explore sample project** for a 16-step fictional shop with no AI requests. Select a message in the folder illustration to see what it establishes.
- In the workspace press **Ctrl+K** to find a project. On a completed analysis, use the same menu to jump to an intelligence tool. Navigation alone does not start a new AI call.
- Review evidence, record answers and regenerate the brief. Review the exact client-facing sections before saving a ScopeDNA version. MutualLock records self-reported acknowledgements. A proposal or a draft edit cannot establish client confirmation.
- For changes, compare a message against the approved version in ScopeShield, model its impact in Ripple Effect, save an estimate and attach it to a change. Applying an accepted change creates a draft for a fresh review. If a simulation times out, reopen its history and review inputs before consenting to a retry.

## Screenshots from local test sessions

| Workflow | Captures |
| --- | --- |
| Landing, dashboard and projects | [Dark](docs/screenshots/dark.png) · [Dashboard](docs/screenshots/dashboard.png) · [Empty](docs/screenshots/dashboard-empty.png) · [Mobile](docs/screenshots/mobile.png) · [Projects](docs/screenshots/projects-dark-390.png) |
| Writing and reviewing | [Workspace](docs/screenshots/editor.png) · [Mobile editor](docs/screenshots/mobile-editor.png) · [Analysis](docs/screenshots/analysis.png) · [Evidence](docs/screenshots/evidence.png) · [Brief](docs/screenshots/brief.png) |
| Project Intelligence | [Tools](docs/screenshots/command.png) · [Time Machine](docs/screenshots/timeline.png) · [Dual Perspective](docs/screenshots/perspectives.png) · [Ripple Effect](docs/screenshots/propagation.png) |
| Decisions and agreement | [HiddenScope](docs/screenshots/hiddenscope.png) · [DealReady](docs/screenshots/readiness.png) · [ScopeDNA](docs/screenshots/diff.png) · [MutualLock](docs/screenshots/mutuallock.png) · [Client review](docs/screenshots/client-review.png) · [ScopeShield](docs/screenshots/scopeshield.png) |

Images above show prepared or fixture data. Historical screenshots from earlier versions remain alongside them for reference.

## Verification and engineering notes

On Linux, 209 backend tests passed on SQLite and again on PostgreSQL. All 33 Chromium tests and both hosting checks passed. TypeScript, production build, dependency consistency and backend lint checks passed. Offline responses exercised the provider interface. Native Windows, physical phones and live provider accuracy remain unverified. This is a local release. No public deployment was made.

| Topic | Documentation |
| --- | --- |
| Setup and testing | [Windows](docs/windows-setup.md) · [Commands and results](docs/testing.md) · [Manual walkthrough and judging demo](docs/manual-verification.md) |
| Implementation | [Phase 6 completion matrix](docs/phase6-implementation.md) · [Changes](docs/phase6-changes.md) · [Phase 7 handover](docs/phase7-handover.md) · [File inventory](docs/files.md) |
| Backend | [Architecture](docs/architecture.md) · [API](docs/api-documentation.md) · [Database](docs/database-schema.md) · [Provider](docs/ai-provider-setup.md) |
| Design | [Visual system](docs/design-system.md) · [Motion](docs/motion-design.md) · [Accessibility](docs/accessibility.md) · [Responsive testing](docs/responsive-testing.md) · [Performance](docs/performance.md) |
| Delivery | [Known limitations](docs/known-limitations.md) · [Production preparation](docs/production-preparation.md) · [Roadmap](docs/development-roadmap.md) · [AI assistance and libraries](docs/ai-assistance.md) |

Frontend sources live in `frontend/src`. FastAPI code, migrations and tests live in `backend`. Runtime packages and provider credentials are deliberately excluded from this archive. Keep backups, databases, .env files, client links and cookies private.
