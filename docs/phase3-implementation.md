# BriefReady 0.3.0 · Phase 3 implementation report

Phase 3 extends the Phase 2.1 project in place in the codebase. The Windows installer uses a separate folder to protect the existing installation. The release runs locally, includes both previous phases and uses the existing backend provider settings. No public deployment was performed.

## Completion matrix

Frontend paths start at `frontend/src` and backend paths start at `backend/app`. “Passed” refers to the executed automated or migration checks below. AI outputs in those checks used controlled fixtures.

| Feature | Status | Frontend | Backend | Persistence | Coverage and result | Limit |
| --- | --- | --- | --- | --- | --- | --- |
| Existing product | Retained | pages, components, layouts, animations | api/projects.py, api/analysis.py, services/records.py | 0001 and 0002 retained | Original 57 backend and 20 browser tests passed | No personal workspace access here |
| Project Intelligence | Implemented | pages/Preflight.tsx, intelligence/Centre.tsx, model.ts | api/intelligence.py, services/studies.py | intelligence_runs | Individual and batch runs, reuse, progress, cancellation, history and outdated states passed | One process, in-memory execution |
| Time Machine | Implemented | intelligence/Scenarios.tsx | agents/intelligence.py, services/decisions.py | Risks in typed run results, decision history | Stage, severity, review, mitigation, bad quotes and reassessment passed | Hypotheses need human review |
| Dual Perspective | Implemented | intelligence/Scenarios.tsx | agents/intelligence.py, api/intelligence.py | Gaps, proposals, decisions and answers | Split view, conflicting or unsupported decisions, proposals, explicit confirmation passed | Attestation by user, no identity verification |
| Dependency review | Implemented | intelligence/Network.tsx, Ripple.tsx | services/ripple.py, services/decisions.py | Validated graph snapshot and decisions | Endpoints, cycles, convergence, direction, confirmation, editing, rejection, list and drag passed | Drag positions are local view state |
| Change simulation | Implemented | intelligence/Ripple.tsx | services/ripple.py, agents/intelligence.py | Run options, impact report, explanation, saved flag | Six change types, stale graph guard, discard, reload and apply passed | Traversal is limited to the reviewed graph and chosen anchor |
| Cost and workload | Implemented | intelligence/Ripple.tsx | schemas/intelligence.py, services/ripple.py | Decimal output strings stored with snapshot | Aggregate, ranges, rounding, invalid numbers, missing data and shared nodes passed | Quality depends on the supplied effort |
| Interview integration | Implemented | components/Interview.tsx, intelligence/Scenarios.tsx | services/decisions.py, services/records.py | intelligence_questions, existing inquiries, answers and citations | Three sources for one question, separate missing decision and updated brief passed | Conservative matching may miss paraphrases |
| Safe change application | Implemented | intelligence/Ripple.tsx, pages/Editor.tsx | api/intelligence.py | Project version and decision with before and after request | Confirmation guard and old revisions verified | User reviews full wording. Cross-version comparison is pending |
| Checklist and export | Implemented | intelligence/Checklist.tsx, components/DocumentEditor.tsx | api/intelligence.py, services/documents.py | delivery_checklists and brief_revisions | Persistent checklist, version conflicts, edits, copy and both exports passed | Tracker is private and separate from exports |
| Responsive motion | Implemented | components/UI.tsx, styles/intelligence.css, components/Innovations.tsx | No extra API needed | Theme preference remains local | Keyboard, reduced motion, screenshots and six Chromium widths passed | Physical devices and frame-rate targets unmeasured |
| Workspace and API | Implemented | services/client.ts, intelligence/model.ts | main.py, api/intelligence.py, schemas/intelligence.py | Workspace → project → analysis → study | Ownership, malformed provider data, cancellation, rate checks, adapter request and version guards passed | No multi-worker quota coordination |
| Upgrade and launcher | Implemented | package.json, package-lock.json, postcss.config.cjs | migrations/versions/0003_intelligence.py, root upgrade.py and Start-BriefReady.cmd | SQLite copy and PostgreSQL migration | Populated SQLite upgrade, both SQL suites and OpenAPI version passed | Native Windows launcher and a real PostgreSQL restore remain untested |

## Recorded results

- Production build and TypeScript passed after a clean npm install. Python dependency check passed.
- 108 backend tests passed on SQLite. The same 108 passed on temporary PostgreSQL. Both emitted two dependency deprecation warnings.
- 24 Chromium tests passed on the production preview with the local fixture API. Widths covered 360, 390, 768, 1024, 1440 and 1920 CSS pixels.
- The old version reproduced the cancellation race. Conditional updates now make cancellation safe across progress writes. Outgoing animated revisions now become inert, addressing duplicate interactive controls during transitions.
- The old synthetic workspace could reopen 18 findings, 14 answers and five revisions after a side-by-side upgrade and use both exports and all three fixture tools.

## Remaining verification

No credential was used to evaluate live Adaption, Gemini or compatible inference. Local fixtures verify state, evidence, UI behaviour and provider requests. They cannot establish model accuracy, account permissions, costs, latency or current service availability. This environment did not run native PowerShell, an actual user's files, physical phones, Firefox or Safari. PostgreSQL was exercised on a clean disposable cluster. The backup helper and restore procedure for a real PostgreSQL deployment were not exercised.

DealReady scoring, advanced ScopeDNA comparison, MutualLock, full stress testing, production hosting and contest submission are outside this release. See docs/testing.md for reproduction commands and docs/manual-verification.md for the integrated trial.
