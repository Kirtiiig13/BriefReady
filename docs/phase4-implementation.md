# BriefReady Phase 4 · implementation report

**CodePulse 48 · Round 2 · local release 0.4.0**

This release extends the 155-file Phase 3 package. It retains the earlier landing page, anonymous workspace, CRUD, live provider adapter, evidence review, clarification interview, checklist, brief editor, exports and the three Phase 3 intelligence tools. Alembic 0004 adds six tables. No new application dependency, published service, competition submission or customer record is included.

## Executed verification

| Run | Result |
| --- | --- |
| Phase 3 before changes | 108 backend tests passed, 24 browser tests passed, production build passed |
| Phase 4 SQLite | 135 passed, 2 upstream deprecation warnings, 35.01 seconds |
| Phase 4 PostgreSQL | 135 passed, same warnings, 53.52 seconds |
| Phase 4 browser | 26 passed in 2.6 minutes in Chromium |
| Dependency and build checks | Clean npm ci, TypeScript, Vite, pip check and Ruff passed |
| Data continuity | Tested a populated copy from 0003 through 0004 with unchanged original file, original browser session, 18 findings, 14 answers, 5 brief revisions and 3 Phase 3 studies |

The database suites repeat the same cases against two engines. AI results were deterministic test fixtures. No live inference, model accuracy, Windows native launch or public deployment was verified. These results are for the supplied source on Linux. Detailed commands and browser coverage are in docs/testing.md.

## Completion matrix

Frontend paths below are relative to frontend/src/scope. Backend paths are relative to backend/app/scope unless otherwise indicated. All rows use the common Command.tsx, model.ts, api.py and ../schemas/scope.py contracts. Backend cases are in backend/tests/test_scope.py and the combined browser journeys are in frontend/tests/scope.spec.ts.

| Feature | Implementation | Frontend | Backend | Persistent records | Executed coverage and limits |
| --- | --- | --- | --- | --- | --- |
| DealReady | Implemented | Ready.tsx | readiness.py, jobs.py | intelligence_runs, kind readiness | Passed score, bands, provisional inputs, N/A, blockers, historical signatures, UI and explanation fixture. Weights require real calibration. |
| ScopeDNA | Implemented | Versions.tsx | versions.py | scope_versions, scope_events, brief_revisions | Passed structured additions, removals, modifications, priority changes, restore and comparison UI. Independent re-extraction does not reconcile semantic IDs. |
| MutualLock | Implemented for bearer review | Versions.tsx, Review.tsx | review.py, versions.py | scope_links, scope_approvals, scope_events | Passed cross-session review, feedback, requested edits, version mismatch, replay, concurrency, expiry, replacement, revocation, export and data isolation. Identity is self-reported. |
| HiddenScope | Implemented | Findings.tsx | agents.py, jobs.py | intelligence_runs, intelligence_questions, intelligence_decisions | Passed deduplication, invalid references, proposal, rejection, graph, owner and interview integration. Suggestion relevance needs live evaluation. |
| ScopeShield | Implemented | Findings.tsx, Shield.tsx | agents.py, changes.py, versions.py | scope_changes, scope_events, scope_versions, intelligence_runs | Passed draft and approved comparison, classifications, invalid excerpts, simulation cost, guarded application, reapproval and PDF. Each application requires a current matching baseline. |
| Responsibility Tracker | Implemented | Planning.tsx | core.py, jobs.py | planning_items, scope_events | Passed suggestion, assignment, agreement, missing resources, score, persistence and brief tests. Keyboard-accessible selectors handle assignment. |
| Acceptance Criteria | Implemented | Planning.tsx | agents.py, core.py, readiness.py | planning_items, scope_events | Passed eligible fact validation, edits, coverage, record requirement and brief inclusion. Outcomes are proposed project checks, never executed client software tests. |
| Requirement Stress Test | Implemented | Findings.tsx | agents.py, jobs.py, readiness.py | intelligence_runs, intelligence_questions | Passed scenario evidence, invalid quote rejection, linked risk deduplication, interview and stale-result tests. Coverage assesses brief wording only. |

## Decisions and limits

- The optional readiness explanation uses the existing provider. Comparison is deterministic and does not use an optional AI narrative. No model can mark a suggestion agreed, approve scope or set an estimate.
- The transaction API uses the existing project and analysis prefix. History and item reads are combined into a dashboard response. Public review uses POST bodies with a URL fragment held by the client. A private link on localhost works only on the same laptop.
- ScopeDNA preserves the original evidence when creating amended or restored drafts. An amendment explicitly takes precedence over historical wording. It does not rewrite the interview or the live source. Only agreeing to a new version changes the baseline. Reconcile intervening edits before applying another request.
- The local worker gate and rate counters are process-local. Public hosting, trusted authentication, shared job infrastructure, backup restoration and live provider benchmarking remain production work. Long histories need pagination.
- Neither a numerical score nor a recorded acknowledgement establishes software reliability, identity or legal enforceability. Use fictional inputs when rehearsing, and never share a private link in a screenshot.

## Running and verifying

Open the separate Windows guide. For the existing Phase 3 installation, stop both services, extract to a fresh Phase 4 directory, use option B before starting the launcher, and retain the original browser profile. Option A creates an independent workspace. The guide includes the 31-step demonstration, individual feature checks, regression cases, expected outputs and troubleshooting. For detail see docs/windows-setup.md, docs/manual-verification.md, docs/dealready.md, docs/scopedna.md, docs/mutuallock.md, docs/phase4-changes.md, docs/ai-assistance.md and docs/production-preparation.md.
