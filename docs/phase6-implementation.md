# Phase 6 | Implementation and verification

**Status on 31 December 2026** — Ready for a controlled deployment after account-specific configuration. No GitHub push, public deployment, live AI usage or competition submission was performed. Public access for judges remains unverified.

## Architecture and release decisions

- The original React/Vite SPA, visual system, motions, local sample tour and application flows remain intact. Vercel will serve static assets and forward same-origin /api requests to one Render Python service. Browser cookies stay on the canonical frontend host. Review tokens travel in a fragment and then a POST body. The actual Render URL must be set and committed before the first Vercel build because the rewrite is part of the deployment configuration.
- Render runs `python -m app.release` from backend. The initial deployment keeps workspaces closed while the frontend domain is unknown. Connectivity and schema probes remain available. Opening writes requires the exact HTTPS frontend origin. AI can stay disabled while sessions, persistence and access controls are checked.
- Production requires PostgreSQL with transport encryption. Local development retains SQLite. Alembic head remains 0004. Startup uses a migration lock and schema checks. A new hosted database starts empty. Laptop cookies cannot open hosted workspaces. The upgrade helper is for a separate local copy only.
- AI calls retain the existing provider adapter, validated references and history. The server limits admissions and concurrent work. The browser polls long jobs. Interrupted runs age out instead of having their actions repeated. Every 30 seconds the service checks for expired work. At the default 300-second budget, thresholds are 305 seconds for core, 315 seconds for active studies and 915 seconds for queued studies in a batch. Reopening a saved result consumes no new inference call. A manual retry may use more credits.
- One worker is intentional. Restart resets process-level counters. Work recorded before an interruption can be recovered or explicitly retried, but an in-memory job is not a durable queue. Before adding replicas, move admissions, job execution and counters into shared infrastructure.

## Executed checks

Linux, Python 3.12.16, Node 24.24.0 and npm 11.21.3. Source baseline was BriefReady-Phase5(1).zip, SHA-256 `252a320615e2b8846b00773c11533977840cf39fafc1fa9d24148db2f99acc5a`. Synthetic projects and controlled provider responses were used throughout.

| Check | Observed result |
| --- | --- |
| Before changes | 184 backend tests on SQLite, the same 184 on PostgreSQL 16.2, 31 Chromium tests and TypeScript + Vite build passed. |
| Dependency and static checks | Isolated Python install, pip check, Ruff on backend, helper and staged-file checker, npm ci, TypeScript and production build passed. No new runtime dependency. |
| Backend unit and integration suite | 209 passed on SQLite in 37.68 s. Same 209 passed on PostgreSQL 16.2 in 62.24 s. Two upstream deprecation warnings about OpenTelemetry and Starlette's httpx test client. Suite count includes mock-provider tests. |
| Hosting unit checks | Two passed. Unconfigured hosted build was deliberately blocked. The Vercel build command passed with a test origin in an isolated copy. No cloud service was contacted to validate that hostname. |
| Browser | 33 Chromium tests passed, including earlier navigation, motion, sample tour, interview and results plus hosted error paths. Tested widths 360, 390, 430, 768, 1024, 1440 and 1920. Updated tests that expected the previous local-only connection label. |
| Production build snapshot | Main JS 364.45 kB and 117.69 kB gzip. Lazy Ripple chunk 205.72 kB and 67.63 kB gzip. These are build measurements, not hosted speed or frame-rate guarantees. |
| Local upgrade | With a populated Phase 5 fixture the same workspace cookie reopened 18 findings, 14 answers, five brief revisions, both exports, three intelligence results, an assessment and a locked version with both approvals. Settings were copied, the original DB remained byte-identical and repeat transfer was refused. |
| Migration and restoration | PostgreSQL 17.10 with TLS rejected serve-only on 0003, upgraded a populated DB to 0004 and passed Alembic check. Separately, pg_dump and pg_restore on PostgreSQL 16.2 reproduced row counts for all 20 public tables including 136 test projects and 23 scope versions. |
| Local production rehearsal | A loopback HTTPS proxy simulated the external rewrite. Bootstrap restricted traffic. Same-host secure cookie, session 204, create 201, read/edit 200, cross-session 404 and delete 204 passed. A Chromium draft survived deep-link refresh and backend restart. A separate mobile context approved a private review, removed the fragment and had no workspace cookie. Reuse failed. Sample secret and project markers were absent from the checked API logs. |
| External checks | No hosted smoke tests or real provider calls. No personal database, native Windows, physical phones, Safari, Firefox, independent audit, managed backup or load test. |

## Deployment completion matrix

“Ready” refers to packaged code. “Deployed” requires an actual release. “Live test” requires verification against that release. Record the real result for each row only after completing the [public checks](production-testing.md).

| Component | Implementation | Configuration | Local test | Public deployment | Live test | Limitation |
| --- | --- | --- | --- | --- | --- | --- |
| GitHub | Ready | Owner and repo pending | Staging rehearsal | No push | Pending | Check visibility |
| Render PostgreSQL | Ready | Private URL pending | PostgreSQL and TLS passed | No | Pending | Plan, retention and backup |
| Migrations | Ready | Automatic at startup | 0004 passed | No | Pending | Back up before upgrades |
| Render backend | Ready | Service pending | Release runner passed | No | Pending | Single instance |
| Health | Ready | Path supplied | Bootstrap and DB passed | No | Pending | Cold start possible |
| Vercel frontend | Ready | Real upstream required | Both build modes exercised | No | Pending | Canonical host needed |
| API proxy | Ready | Edit via set-backend | Loopback HTTPS passed | No | Pending | Verify platform headers |
| Workspace sessions | Ready | Exact origin required | CRUD and isolation passed | No | Pending | Losing cookie loses access |
| Adaption | Ready | Off until authorised | Mocked responses passed | No | Pending | Model, quota and output quality |
| Project Time Machine | Ready | Inherits provider | Fixtures passed | No | Pending | Hypothetical risks |
| Dual Perspective AI | Ready | Inherits provider | Fixtures passed | No | Pending | Human review |
| Requirement Ripple Effect | Ready | Inherits provider | Simulation, paths and arithmetic passed | No | Pending | Numeric inputs needed |
| HiddenScope | Ready | Inherits provider | Fixtures passed | No | Pending | Proposals only |
| Responsibility Tracker | Ready | Owner decisions | Save and review passed | No | Pending | Agreement required |
| Acceptance Criteria | Ready | Review decisions | Coverage flow passed | No | Pending | Check measurability |
| Requirement Stress Test | Ready | Inherits provider | Fixtures passed | No | Pending | No guarantee of delivery |
| DealReady | Ready | Existing weights | Scoring passed | No | Pending | Planning indicator |
| ScopeDNA | Ready | DB | Version and comparison passed | No | Pending | Verify shared fields |
| MutualLock | Ready | DB and review lifetime | Two decisions passed | No | Pending | Self-reported names |
| MutualLock public review | Ready | Canonical domain pending | Independent reviewer passed | No | Pending | Protect bearer link |
| ScopeShield | Ready | Approved scope needed | Change flow passed | No | Pending | Explicit application only |
| PDF export | Ready | Packaged fonts | Generated and checked | No | Pending | Verify downloaded layout |
| Markdown export | Ready | No extra setting | Generated and checked | No | Pending | Verify attachment headers |
| Mobile responsiveness | Ready | Existing UI | Chromium emulation passed | No | Pending | Physical devices pending |
| Security | Controls added | Review account policies | Boundary tests passed | No | Pending | No independent security audit |
| Data persistence | Ready | Hosted database pending | Restart and local restore passed | No | Pending | No local data uploaded |

For supporting details see [changes](phase6-changes.md), [reproduction](testing.md), [security review](security-review.md) and [handover](phase7-handover.md).
