# BriefReady Phase 5 · changes from the final Phase 4 archive

This is a complete local v0.5.0 release for CodePulse 48. The source baseline is `BriefReady-Phase4123.zip`. The archive wrapper was normalised to a single `BriefReady/` root. File comparisons use relative paths and SHA-256 content digests, including documentation and browser captures.

## What changed

- **UI and animation.** A layered indigo folder turns message fragments into an evidence-backed sheet. The illustration responds to pointer and keyboard input. The offline sample has 16 stages. The dashboard highlights the latest project and items needing review. A focusable outline and reading preview support longer briefs. Movement conveys selections, evidence, dependencies, scores and approvals. Reduced motion and native text interaction stay available.
- **Usability.** Quick actions find projects and tools. Grid and list preferences persist when local storage is available. Interview navigation, proposal status, criteria formatting, owner and decision filters and the handoff from ScopeShield to the graph reduce re-entry. Comparison, private review and small-screen controls follow the same visual language.
- **Backend and reliability.** The activity endpoint reads workspace-specific saved state without triggering paid work. Previous Time Machine, stress and simulation fixes are integrated. Structured reference validation, compact simulation inputs, operation-specific time limits and a consented retry protect prior results. The migration helper moves Phase 4 configuration and a verified standard SQLite copy into a separate installation.
- **Performance.** Workspace, intelligence and graph chunks load separately. The main JS chunk compressed size fell from 130.11 to 117.33 kB. A complete offline tour generated zero API requests during the test. No absolute loading speed or frame rate is promised.
- **Compatibility.** Existing saved requests, evidence, interview answers, revisions, exports, studies, all eight scope tools, link review and anonymous sessions remain supported. No schema change from Alembic 0004. No new application dependencies. Existing frontend package and lock versions move to 0.5.0. The separate axe-core scan tool is outside the release.
- **Executed checks.** Baseline 135 tests per database and 26 browser cases passed. Phase 5 passed 184 tests per database, 31 browser cases, TypeScript, Vite build, pip check and Ruff. A populated SQLite upgrade preserved scope approvals and the original database checksum.
- **Limits.** Controlled model outputs test workflow and recovery. Live endpoint latency, billing and quality, native Windows commands, actual project data, physical devices and production hosting remain unverified. An anonymous workspace still needs its cookie. Approvals use self-reported names. No deployment was performed.

## File comparison

### New files (46)

- `backend/app/api/activity.py`
- `backend/app/scope/stress.py`
- `backend/tests/browser_recovery.py`
- `backend/tests/test_activity.py`
- `backend/tests/test_seller_change.py`
- `backend/tests/test_simulation_timeout.py`
- `backend/tests/test_stress_references.py`
- `backend/tests/test_stress_timeout.py`
- `backend/tests/test_time_machine_links.py`
- `docs/accessibility.md`
- `docs/design-system.md`
- `docs/known-limitations.md`
- `docs/motion-design.md`
- `docs/performance.md`
- `docs/phase5-changes.md`
- `docs/phase5-implementation.md`
- `docs/responsive-testing.md`
- `docs/screenshots/analysis.png`
- `docs/screenshots/brief.png`
- `docs/screenshots/dashboard-empty.png`
- `docs/screenshots/evidence.png`
- `docs/screenshots/hiddenscope.png`
- `docs/screenshots/landing-dark-1024.png`
- `docs/screenshots/landing-dark-1920.png`
- `docs/screenshots/landing-dark-360.png`
- `docs/screenshots/landing-dark-390.png`
- `docs/screenshots/landing-dark-430.png`
- `docs/screenshots/landing-dark-768.png`
- `docs/screenshots/landing-light-1024.png`
- `docs/screenshots/landing-light-1920.png`
- `docs/screenshots/landing-light-360.png`
- `docs/screenshots/landing-light-430.png`
- `docs/screenshots/landing-light-768.png`
- `docs/screenshots/mutuallock.png`
- `docs/screenshots/projects-dark-1440.png`
- `docs/screenshots/projects-dark-390.png`
- `docs/screenshots/projects-light-1440.png`
- `docs/screenshots/projects-light-390.png`
- `docs/screenshots/scopeshield.png`
- `frontend/src/components/Activity.tsx`
- `frontend/src/components/QuickFind.tsx`
- `frontend/src/components/SampleLab.tsx`
- `frontend/src/styles/studio.css`
- `frontend/src/utils/preferences.ts`
- `frontend/tests/recovery.spec.ts`
- `frontend/tests/studio.spec.ts`

### Modified files (65)

- `README.md`
- `Start-BriefReady.cmd`
- `backend/.env.example`
- `backend/app/agents/intelligence.py`
- `backend/app/core/config.py`
- `backend/app/main.py`
- `backend/app/schemas/intelligence.py`
- `backend/app/scope/agents.py`
- `backend/app/services/providers.py`
- `backend/tests/test_intelligence.py`
- `docs/ai-assistance.md`
- `docs/ai-provider-setup.md`
- `docs/api-documentation.md`
- `docs/architecture.md`
- `docs/development-roadmap.md`
- `docs/files.md`
- `docs/manual-verification.md`
- `docs/screenshots/client-review.png`
- `docs/screenshots/command.png`
- `docs/screenshots/dark.png`
- `docs/screenshots/dashboard.png`
- `docs/screenshots/diff.png`
- `docs/screenshots/editor.png`
- `docs/screenshots/intelligence.png`
- `docs/screenshots/landing.png`
- `docs/screenshots/mobile-editor.png`
- `docs/screenshots/mobile.png`
- `docs/screenshots/perspectives.png`
- `docs/screenshots/propagation.png`
- `docs/screenshots/readiness.png`
- `docs/screenshots/timeline.png`
- `docs/testing.md`
- `docs/windows-setup.md`
- `frontend/.env.example`
- `frontend/package-lock.json`
- `frontend/package.json`
- `frontend/src/animations/Cursor.tsx`
- `frontend/src/components/DocumentEditor.tsx`
- `frontend/src/components/Intelligence.tsx`
- `frontend/src/components/Interview.tsx`
- `frontend/src/components/PreflightArt.tsx`
- `frontend/src/components/Provider.tsx`
- `frontend/src/components/UI.tsx`
- `frontend/src/components/WorkspaceUI.tsx`
- `frontend/src/intelligence/Centre.tsx`
- `frontend/src/intelligence/Network.tsx`
- `frontend/src/intelligence/Ripple.tsx`
- `frontend/src/layouts/Workspace.tsx`
- `frontend/src/main.tsx`
- `frontend/src/pages/Editor.tsx`
- `frontend/src/pages/Landing.tsx`
- `frontend/src/pages/Preflight.tsx`
- `frontend/src/pages/Projects.tsx`
- `frontend/src/scope/Command.tsx`
- `frontend/src/scope/Findings.tsx`
- `frontend/src/scope/Planning.tsx`
- `frontend/src/scope/Ready.tsx`
- `frontend/src/scope/Versions.tsx`
- `frontend/src/services/client.ts`
- `frontend/src/styles/landing.css`
- `frontend/tests/analysis.spec.ts`
- `frontend/tests/intelligence.spec.ts`
- `frontend/tests/preflight.spec.ts`
- `frontend/tests/scope.spec.ts`
- `upgrade.py`

### Removed files (0)

None.
