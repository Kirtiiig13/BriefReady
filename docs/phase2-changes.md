> Historical release notes. Use [Phase 3 Windows setup](windows-setup.md) for the current installation.

# BriefReady Phase 2 file changes

Compared by file content against the supplied Phase 1 release. Paths are relative to the extracted BriefReady directory. All 79 original paths are present. The ZIP contains 119 files, including 54 unchanged files. The first migration is byte-for-byte unchanged.

## New files (40)

- `backend/app/agents/intake.py`
- `backend/app/api/analysis.py`
- `backend/app/fonts/LICENSE-Noto.txt`
- `backend/app/fonts/NotoSans-Bold.ttf`
- `backend/app/fonts/NotoSans-Regular.ttf`
- `backend/app/fonts/NotoSansArabic-Regular.ttf`
- `backend/app/fonts/NotoSansDevanagari-Regular.ttf`
- `backend/app/fonts/NotoSansSymbols2-Regular.ttf`
- `backend/app/models/analysis.py`
- `backend/app/schemas/analysis.py`
- `backend/app/services/documents.py`
- `backend/app/services/execution.py`
- `backend/app/services/providers.py`
- `backend/app/services/records.py`
- `backend/migrations/versions/0002_preflight.py`
- `backend/tests/__init__.py`
- `backend/tests/browser_app.py`
- `backend/tests/fixtures_ai.py`
- `backend/tests/test_analysis.py`
- `backend/tests/test_http_provider.py`
- `backend/tests/test_migration.py`
- `docs/ai-provider-setup.md`
- `docs/phase2-changes.md`
- `docs/phase2-implementation.md`
- `docs/phase3-integration.md`
- `docs/screenshots/phase2-brief.png`
- `docs/screenshots/phase2-evidence.png`
- `docs/screenshots/phase2-interview.png`
- `docs/screenshots/phase2-mobile.png`
- `docs/screenshots/phase2-overview.png`
- `docs/screenshots/phase2-pipeline.png`
- `docs/windows-setup.md`
- `frontend/src/components/DocumentEditor.tsx`
- `frontend/src/components/Intelligence.tsx`
- `frontend/src/components/Interview.tsx`
- `frontend/src/components/Provider.tsx`
- `frontend/src/pages/Preflight.tsx`
- `frontend/src/styles/preflight.css`
- `frontend/src/types/preflight.ts`
- `frontend/tests/analysis.spec.ts`

## Modified files (25)

- `README.md`
- `Start-BriefReady.cmd`
- `backend/.env.example`
- `backend/app/agents/contracts.py`
- `backend/app/core/config.py`
- `backend/app/main.py`
- `backend/app/services/llm.py`
- `backend/migrations/env.py`
- `backend/requirements.in`
- `backend/requirements.txt`
- `docs/ai-assistance.md`
- `docs/api-documentation.md`
- `docs/architecture.md`
- `docs/development-roadmap.md`
- `docs/files.md`
- `docs/testing.md`
- `frontend/.env.example`
- `frontend/package-lock.json`
- `frontend/package.json`
- `frontend/src/components/Showcase.tsx`
- `frontend/src/layouts/Workspace.tsx`
- `frontend/src/pages/Editor.tsx`
- `frontend/src/pages/Settings.tsx`
- `frontend/src/services/client.ts`
- `frontend/tests/preflight.spec.ts`

## Deleted files

None.

The comparison excludes virtual environments, generated databases, dependency directories, build output, browser test output, private environment files and caches.
