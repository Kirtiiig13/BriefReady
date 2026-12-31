# Troubleshooting by symptom

Stop at the first failed gate. In browser developer tools use Network to inspect method, path, status, response type and timing. Match the request ID to Render logs. Never send raw network archives, session values, review URLs, database credentials or client text. Do not discard a browser profile to fix a service outage.

## Local setup and GitHub

| Symptom | Inspect and confirm | Fix and expected result |
| --- | --- | --- |
| npm EPERM or busy port | A running Vite process can lock lightningcss. Look for the two old server windows and ports 5173 and 8000. | Ctrl+C in the matching windows. Retry npm.cmd ci in frontend only after shutdown. Expect a clean install. |
| Migration helper refuses to copy | Check both folders and existence of backend\.env, frontend\.env and backend\briefready.db. | For an existing transfer verify it first. For a fresh retry extract elsewhere. Expect the verified count. Never overwrite a live copy. |
| Not a Git repository | In CMD use cd and dir, then git rev-parse --show-toplevel. | Change to the extracted BriefReady root. Initialise only a fresh untracked root. git status should list the intended project. |
| Incorrect remote or origin exists | Compare git remote -v with the owner's clone URL. | If this is your new local repository and the destination is verified, use `git remote set-url origin "%REPO_URL%"` with the correct variable from step 2. git ls-remote origin should succeed. |
| main ref missing | git branch --show-current and git log -1 show a different branch or no commit. | Complete the first reviewed commit then use git branch -M main on the fresh repo. Confirm git log -1 main. |
| Authentication rejected | Check the signed-in GitHub account and repository permission. | Use the Git Credential Manager browser sign-in for the right account. git ls-remote should succeed. Never embed a token. |
| Push rejected | git fetch origin and git log --oneline --graph --all reveal an existing branch, or GitHub reports branch rules. | Preserve both histories. Integrate reviewed changes through a branch and pull request or use the intended empty repo. Verify remote commit. Avoid force pushes. |
| Secret staged or pushed | Review git status --short and py -3.11 scripts\check_staged.py. | Stop. Remove a mistakenly staged private file with git rm --cached -- followed by its quoted path. Ensure ignored. If exposed, revoke and rotate first, restrict access, follow GitHub's sensitive-data removal process and review all history. A clean scanner alone cannot establish removal. |

## Render

| Symptom | Inspect and confirm | Fix and expected result |
| --- | --- | --- |
| Build failed or module missing | Find first pip or import error. Check root, requirements and selected Python. | Use root backend and the step 4 build command. Commit the lock and source together. Expect pip check to succeed. |
| Unsupported Python or missing wheel | Check build log interpreter and ABI against the version setting. | Use the tested PYTHON_VERSION in step 4, clear the build cache if necessary and rebuild. Expect compatible wheels. |
| Startup error or no port | Check service type, working directory and Uvicorn bind address. | Use a Python web service and python -m app.release. Remove overrides of PORT and reload. Expect the supplied port on 0.0.0.0. |
| Missing environment variable | Startup fails before traffic. Compare the names and boolean values to the server template in the correct service. | Correct the missing setting privately, save and redeploy. Expect schema readiness. |
| Database connection or driver failure | Check database availability, region, internal host, scheme, TLS and psycopg installation. | Use the intended fresh private PostgreSQL URL and locked psycopg dependencies. Never fall back to SQLite. Expect connected health. |
| Alembic failure | Read first revision error. Inspect alembic current and heads in an authorised environment. | Back up first. Correct the revision file, privilege or connection issue and run the release step once. Expect 0004. Never stamp past a failure. |
| Health failure or cold start | Compare direct /api/v1/live and /api/v1/health. A working live endpoint with failing health indicates readiness trouble. A sleeping instance may delay both. | Check logs, database, schema and exact health path. Allow wake-up, then repeat only the probes. Expect 200 JSON from both. |
| Interrupted background work | Check run history, worker restart time and duration. | Reopen after the recovery window. Expired jobs should terminate with an error. Check existing results before consenting to one retry. Do not run multiple workers. |

## Vercel and browser

| Symptom | Inspect and confirm | Fix and expected result |
| --- | --- | --- |
| Build or TypeScript failure | Compare commit, Node version, first tsc diagnostic, lockfile and build guard. | From frontend on Node 24 run npm.cmd ci and npm.cmd run build. Fix the cited type or path casing. Configure the real API host and rerun build:vercel. Expect dist/index.html. |
| Build succeeds, homepage missing | Compare project root and output to build log. | Use frontend and dist. Remove conflicting overrides and deploy the correct commit. Expect a rendered landing page. |
| Missing variable or localhost calls | Inspect the built request host and Vercel production environment. | Use VITE_API_BASE=/api/v1 or leave it unset. Rebuild. Expect same-host requests. The backend hostname belongs in the rewrite. |
| Refresh 404 on app or review | Direct GET returns a hosting error instead of HTML. | Deploy the frontend vercel.json and explicit SPA routes. Refresh /app/settings and /review. Both should load the app. |
| Proxy returns HTML, 404 or gateway error | Compare direct and frontend /api/v1/health. Check first rewrite and scheme. | Run set-backend with the actual Render origin, push the generated config and redeploy. Expect matching JSON. Never rewrite API errors to HTML. |
| CORS or 403 forbidden | Compare Origin with the exact canonical origin in ALLOWED_ORIGINS and check for a redirect, preview domain or stripped header. | Open the canonical hostname, update Render and redeploy as in step 7. Verify writes via that host. Keep the origin check enabled. |
| 401 or workspace missing after refresh | Inspect /session status and blocked cookie reason in DevTools. Check host, HTTPS, profile, Set-Cookie forwarding and whether Cookie returns on the next call. | Restore original host and profile, correct proxy, then reload. Expect 204 and own projects. A lost anonymous cookie has no password reset. A provider 401 instead needs the correct backend key. |
| 404 on an API resource | Verify path, project version, profile and workspace. GET / on the API has no page. | Use the owning profile and current path. Another session should continue to get 404. |
| 409, 413 or 422 | Check stale version, payload size or validation fields. | Reopen latest saved data before editing, shorten oversized input or correct required fields. Expect one successful write. |
| 429 | Check retry timing, app limits and provider quota. | Stop parallel calls. Wait for the window or restore approved capacity. Retry only after checking history. |
| 500 | Match request ID with a server exception and migration state. | Fix the underlying release or roll back a compatible commit. Recheck health and the minimal failing action. |
| 502 / 503 / 504 | Compare direct health with proxied health. Look for an unreachable upstream, closed bootstrap, saturation or timeout respectively. | Restore the correct host and readiness, finish step 7 when ready and wait for capacity. Verify saved work before resubmitting. |
| AI timeout, truncation or unsupported reference | Inspect provider status, model access, elapsed time and named failure. Check whether earlier results remain. | Correct account settings or shorten the test. Respect server time limits, review token limits and retry once with consent. Expect a saved validated result or explicit error. Do not loosen evidence checks. |
| Private review fails | Check production domain, fragment copied in full, expiry, revocation, existing response and latest frozen version. | Open a fresh valid link privately in a separate browser. Approve a new version first when necessary. A stale or consumed link should stay unusable. |

If a public workspace leaks information or a broken migration threatens data, follow [backup and rollback](backup-and-rollback.md) and stop public testing until resolved.
