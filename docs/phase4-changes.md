# BriefReady Phase 4 · file changes

Compared byte-for-byte with the 155-file Phase 3 source snapshot. The final release includes 190 files, with 35 new, 38 modified and 0 removed. Paths are relative to BriefReady. Local machine configuration and generated dependencies are outside this comparison.

## Why these files changed

- The new app/scope package extends the existing analysis boundary, provider worker, typed contracts, shared interview and estimate calculator. The Phase 3 endpoints still serve their original kinds.
- Migration 0004 adds planning_items, scope_versions, scope_links, scope_approvals, scope_changes and scope_events. The first three migrations remain byte-identical. Historical AI studies and readiness share the established intelligence store.
- A project-scoped immutable snapshot and separate share projection keep draft edits out of approved exports. Public token access uses a fragment and request body. The local workflow acknowledges scope using self-reported names.
- React adds four navigation groups, animated readiness, version comparison, linked planning forms, stress and discovery findings, change history and a separate client screen. Existing landing, CRUD, interview, checklist, PDF, Markdown and graph interactions remain.
- No new runtime dependencies. The frontend manifest and lock now identify 0.4.0. Existing Python pins are preserved. Setup adds a Phase 3 backup and transfer path, optional local settings, client routing and Windows instructions.
- Tests include isolated model fixtures and a second browser context. The verification guide, implementation matrix and screenshots reflect this release. Live inference accuracy, native Windows execution and public production readiness remain unverified. Scoring weights are product defaults, identity is self-reported and jobs have single-process coordination.

## New files

- `backend/app/models/scope.py`
- `backend/app/schemas/scope.py`
- `backend/app/scope/__init__.py`
- `backend/app/scope/agents.py`
- `backend/app/scope/api.py`
- `backend/app/scope/changes.py`
- `backend/app/scope/core.py`
- `backend/app/scope/jobs.py`
- `backend/app/scope/readiness.py`
- `backend/app/scope/review.py`
- `backend/app/scope/versions.py`
- `backend/migrations/versions/0004_scope_controls.py`
- `backend/tests/scope_fixtures.py`
- `backend/tests/test_scope.py`
- `docs/dealready.md`
- `docs/mutuallock.md`
- `docs/phase4-changes.md`
- `docs/phase4-implementation.md`
- `docs/production-preparation.md`
- `docs/scopedna.md`
- `docs/screenshots/client-review.png`
- `docs/screenshots/command.png`
- `docs/screenshots/diff.png`
- `docs/screenshots/readiness.png`
- `frontend/src/scope/Command.tsx`
- `frontend/src/scope/Common.tsx`
- `frontend/src/scope/Findings.tsx`
- `frontend/src/scope/Planning.tsx`
- `frontend/src/scope/Ready.tsx`
- `frontend/src/scope/Review.tsx`
- `frontend/src/scope/Shield.tsx`
- `frontend/src/scope/Versions.tsx`
- `frontend/src/scope/model.ts`
- `frontend/src/styles/scope.css`
- `frontend/tests/scope.spec.ts`

## Modified files

- `README.md`
- `Start-BriefReady.cmd`
- `backend/.env.example`
- `backend/app/agents/intelligence.py`
- `backend/app/api/intelligence.py`
- `backend/app/core/config.py`
- `backend/app/main.py`
- `backend/app/services/decisions.py`
- `backend/app/services/documents.py`
- `backend/app/services/records.py`
- `backend/app/services/studies.py`
- `backend/migrations/env.py`
- `backend/tests/intel_fixtures.py`
- `docs/ai-assistance.md`
- `docs/ai-provider-setup.md`
- `docs/api-documentation.md`
- `docs/architecture.md`
- `docs/database-schema.md`
- `docs/development-roadmap.md`
- `docs/files.md`
- `docs/manual-verification.md`
- `docs/phase4-integration.md`
- `docs/testing.md`
- `docs/windows-setup.md`
- `frontend/.env.example`
- `frontend/index.html`
- `frontend/package-lock.json`
- `frontend/package.json`
- `frontend/src/components/Intelligence.tsx`
- `frontend/src/components/Interview.tsx`
- `frontend/src/intelligence/Centre.tsx`
- `frontend/src/intelligence/Ripple.tsx`
- `frontend/src/intelligence/Scenarios.tsx`
- `frontend/src/intelligence/model.ts`
- `frontend/src/main.tsx`
- `frontend/src/pages/Preflight.tsx`
- `frontend/vercel.json`
- `upgrade.py`

## Removed files

None.
