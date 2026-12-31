# BriefReady Phase 3 · file changes

Compared byte-for-byte with the clean 126-file Phase 2.1 source snapshot. The final release includes 155 files, with 29 new, 37 modified and 0 removed. Paths are relative to BriefReady. Local machine configuration and generated dependencies are outside this comparison.

## Why these files changed

- A shared Project Intelligence router scopes all three tools to one completed core analysis. The service layer validates one typed evidence projection and isolates provider inference, review decisions and deterministic traversal.
- Alembic revision 0003 adds four tables for historical studies, review records, interview origins and the missing checklist. The 0001 and 0002 migrations remain byte-identical.
- Time, dual and dependency snapshots share a typed envelope. Graph costs use the Python standard library. No additional Python packages were required, so the pinned Python dependency files are unchanged.
- The existing provider adapter now removes exclusive numeric bounds from outbound portable JSON schemas while retaining local validation. Per-attempt and run defaults were extended to accommodate slower models.
- React Flow 12.12.1 and its npm lock entries provide the interactive graph. The live tab, scenarios, checklist and simulation UI reuse the design system. The old visitor demo still uses labelled samples.
- Existing review and export flows gained origin indicators, safely escaped generated Markdown lists and inert outgoing panels. A conditional cancellation update fixes the observed progress-write race. The prior decisions module received a membership-expression lint fix.
- The Windows launcher checks both ports before dependency installation, reducing the chance of a locked native package. The helper performs a separate, verified SQLite copy and preserves private settings. Existing PostCSS isolation is retained.
- New provider fixtures, API tests, browser journeys and screenshots cover the workflows. Historical documentation is labelled and the Windows guide now covers upgrade, fresh install and troubleshooting.

## New files

- `backend/app/agents/intelligence.py`
- `backend/app/api/intelligence.py`
- `backend/app/models/intelligence.py`
- `backend/app/schemas/intelligence.py`
- `backend/app/services/decisions.py`
- `backend/app/services/ripple.py`
- `backend/app/services/studies.py`
- `backend/migrations/versions/0003_intelligence.py`
- `backend/tests/intel_fixtures.py`
- `backend/tests/test_intelligence.py`
- `docs/database-schema.md`
- `docs/innovation-architecture.md`
- `docs/manual-verification.md`
- `docs/phase3-changes.md`
- `docs/phase3-implementation.md`
- `docs/phase4-integration.md`
- `docs/screenshots/intelligence.png`
- `docs/screenshots/perspectives.png`
- `docs/screenshots/propagation.png`
- `docs/screenshots/timeline.png`
- `frontend/src/intelligence/Centre.tsx`
- `frontend/src/intelligence/Checklist.tsx`
- `frontend/src/intelligence/Network.tsx`
- `frontend/src/intelligence/Ripple.tsx`
- `frontend/src/intelligence/Scenarios.tsx`
- `frontend/src/intelligence/model.ts`
- `frontend/src/styles/intelligence.css`
- `frontend/tests/intelligence.spec.ts`
- `upgrade.py`

## Modified files

- `README.md`
- `Start-BriefReady.cmd`
- `backend/.env.example`
- `backend/app/agents/decisions.py`
- `backend/app/api/analysis.py`
- `backend/app/core/config.py`
- `backend/app/main.py`
- `backend/app/schemas/analysis.py`
- `backend/app/services/documents.py`
- `backend/app/services/providers.py`
- `backend/app/services/records.py`
- `backend/migrations/env.py`
- `backend/tests/fixtures_ai.py`
- `docs/ai-assistance.md`
- `docs/ai-provider-setup.md`
- `docs/api-documentation.md`
- `docs/architecture.md`
- `docs/development-roadmap.md`
- `docs/files.md`
- `docs/phase2-changes.md`
- `docs/phase2-implementation.md`
- `docs/phase2.1.md`
- `docs/phase3-integration.md`
- `docs/testing.md`
- `docs/windows-setup.md`
- `frontend/.env.example`
- `frontend/package-lock.json`
- `frontend/package.json`
- `frontend/src/components/DocumentEditor.tsx`
- `frontend/src/components/Innovations.tsx`
- `frontend/src/components/Interview.tsx`
- `frontend/src/components/UI.tsx`
- `frontend/src/pages/Editor.tsx`
- `frontend/src/pages/Preflight.tsx`
- `frontend/src/services/client.ts`
- `frontend/src/styles/preflight.css`
- `frontend/src/types/preflight.ts`

## Removed files

None.
