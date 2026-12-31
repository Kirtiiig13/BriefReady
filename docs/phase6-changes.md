# BriefReady Phase 6 | Change report

Version 0.6.0 compared with the supplied BriefReady-Phase5(1).zip. This report describes the complete source ZIP. It contains no local database or deployment credentials.

## What changed

- Configuration and operations. Added separate production templates, an optional Render blueprint, a single-process release entry point, migration and serve modes, Vercel rewrites, a hostname setter, a staged-file check and repeatable public smoke tests. The hosted build requires your actual backend origin. Local Vite continues to work independently.
- Backend. Added readiness and liveness checks, startup configuration checks, request IDs, bounded admissions, shared worker capacity and expiry of interrupted jobs. Changed operational logging to avoid sensitive request details. Retries remain deliberate.
- Frontend. Preserved the existing design and workflow. Improved startup, proxy and lazy-route failures, theme boot and hosted reviewer guidance. Kept public application routes refreshable. Added route and hosting tests.
- Database. Production requires PostgreSQL with TLS, a bounded pool and a controlled Alembic startup. No schema changes or reset. The existing head is 0004. Windows transfer takes a verified local copy of the prior SQLite database and configuration.
- Security. Added strict production origins, secure host-only cookies, limits on request bodies, restrictive response headers, closed bootstrap and checks for private files. Client-side environment variables are public. Keep all credentials in protected backend settings.
- Tests. Before changes 184 backend tests per database and 31 browser tests passed. After changes 209 tests passed separately on SQLite and PostgreSQL, 33 in Chromium and 2 in the hosting suite. Dependency checks, TypeScript, both frontend build paths, local TLS, upgrade, PostgreSQL restore, session isolation and reviewer flow passed. Two upstream backend deprecation warnings remain.
- Outstanding. No public hostname, GitHub push, hosted database, real inference or submission. Native Windows and physical devices need testing. Anonymous cookie recovery and process-local job limits remain. See docs/phase6-implementation.md for the full matrix and docs/deployment-guide.md for the next steps.

## New files (28)

- `backend/.env.production.example`
- `backend/app/core/boundary.py`
- `backend/app/core/capacity.py`
- `backend/app/core/health.py`
- `backend/app/release.py`
- `backend/app/services/recovery.py`
- `backend/tests/test_production.py`
- `docs/backup-and-rollback.md`
- `docs/costs.md`
- `docs/deployment-guide.md`
- `docs/environment-variables.md`
- `docs/phase6-changes.md`
- `docs/phase6-implementation.md`
- `docs/phase7-handover.md`
- `docs/postgresql-setup.md`
- `docs/production-testing.md`
- `docs/render-deployment.md`
- `docs/security-review.md`
- `docs/troubleshooting.md`
- `docs/vercel-deployment.md`
- `frontend/.env.production.example`
- `frontend/public/theme.js`
- `frontend/scripts/hosting.mjs`
- `frontend/scripts/hosting.test.mjs`
- `frontend/scripts/smoke.mjs`
- `frontend/tests/hosting.spec.ts`
- `render.yaml`
- `scripts/check_staged.py`

## Modified files (38)

- `.gitignore`
- `README.md`
- `Start-BriefReady.cmd`
- `backend/.env.example`
- `backend/app/api/analysis.py`
- `backend/app/core/config.py`
- `backend/app/database/session.py`
- `backend/app/main.py`
- `backend/app/services/execution.py`
- `backend/app/services/providers.py`
- `backend/app/services/studies.py`
- `backend/app/services/workspaces.py`
- `backend/migrations/env.py`
- `docs/ai-assistance.md`
- `docs/api-documentation.md`
- `docs/architecture.md`
- `docs/development-roadmap.md`
- `docs/files.md`
- `docs/known-limitations.md`
- `docs/manual-verification.md`
- `docs/phase5-changes.md`
- `docs/production-preparation.md`
- `docs/testing.md`
- `docs/windows-setup.md`
- `frontend/.env.example`
- `frontend/index.html`
- `frontend/package-lock.json`
- `frontend/package.json`
- `frontend/src/components/Provider.tsx`
- `frontend/src/main.tsx`
- `frontend/src/pages/Settings.tsx`
- `frontend/src/scope/Review.tsx`
- `frontend/src/scope/Versions.tsx`
- `frontend/src/scope/model.ts`
- `frontend/src/services/client.ts`
- `frontend/tests/preflight.spec.ts`
- `frontend/vercel.json`
- `upgrade.py`

## Removed files (0)

None.
