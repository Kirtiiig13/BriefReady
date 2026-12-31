# Persisted data · Alembic 0004

The previous head was 0003. The 0004 migration adds six tables. It leaves the Phase 1 through Phase 3 revisions intact and uses portable UUID, timezone-aware timestamp, text and SQLAlchemy JSON columns. SQLite foreign keys are enabled on connection. PostgreSQL uses the existing psycopg driver.

| Table | Parent and purpose |
| --- | --- |
| workspaces | Anonymous token digest and creation time. Raw tokens stay in the browser. |
| projects | Workspace FK, project details, original request, status, timestamps and optimistic version. |
| analysis_runs | Workspace and project FKs, source request and version, answer version, processing state, provider, sequence. |
| requirements | Analysis FK, immutable extraction category, kind, text, order and warning. New clarification decisions start missing. |
| clarification_questions | Analysis, requirement, optional parent, priority, category, text, state and conflict. |
| clarification_answers | Question, analysis, answer version, text and attestation flags. |
| evidence_references | Analysis, requirement and optional answer, exact quote and exclusive offsets. |
| generated_briefs and brief_revisions | Analysis document, current revision, answer version and preserved generated or user-edited sections. |
| intelligence_runs | Analysis FK plus kind, slot, status, answer_version, provider, model, options, inputs, result, safe error, saved flag, revision and timestamps. Unique (run_id, slot), index (run_id, kind, created_at). |
| intelligence_decisions | Study FK, subject, action, note, details and timestamp. Append-only review, question linking and application records with previous state as appropriate. |
| intelligence_questions | Study and interview question FKs, origin, subject, requirement IDs and creation flag. Unique (study_id, subject). Multiple studies can reference the same question. |
| delivery_checklists | Unique analysis FK, items and optimistic revision. The initial projection uses confirmed deliverables. A saved list becomes an independent private tracker. |

Each intelligence record reaches the owning workspace through the existing analysis. The backend enforces that chain before reading or writing. Deleting a project cascades through its children. Discarding a simulation marks it discarded and excludes it from application history. The audit trail and linked interview entries remain.

## Why bounded documents

An analysis is retrieved and validated as a whole. Storing its complete typed result retains evidence from the time of review even if a later answer changes. Time results include each risk UUID, sources, stage, status and note. Dual results contain each comparison UUID, one source requirement, the alternative readings, severity, suggested question, resolution and review status. Graph nodes preserve core UUIDs and assign fresh IDs to suggestions. Edges include their own ID, endpoints, relationship, explanation, evidence endpoint IDs, provenance and status. Simulation documents retain the graph snapshot, plan, distances, paths, affected deliverables, numerical estimates and a separate explanation.

Nested UUIDs inside JSON are validated by the application. They are not independent SQL foreign keys. Optimistic revisions reject stale writes, with the original data and intent retained in the decision history. Normalise individual entities later if the product needs cross-project reporting or concurrent editing of individual edges.

## Operational precautions

Run Alembic from backend against the intended store. Back up first. The 0004 downgrade drops all six scope tables and their review history. Do not use downgrade as a routine rollback. An upgraded copy retains the original browser access only when the correct cookie and workspace row both survive. Data and snapshots may contain private client text. Keep database files and backups outside source control.

## Migration 0004

| Table | Relationship and invariants |
| --- | --- |
| planning_items | Analysis and requirement, optional source study. Unique identity per run, optimistic revision and typed JSON for assignments or criteria. |
| scope_versions | Project, analysis, brief revision and optional parent. Unique number per project. Source fingerprint, private snapshot, frozen shared projection, actor and reason. |
| scope_links | Version, unique token digest, expiration, state and concurrency revision. No raw token. |
| scope_approvals | One row per version and participant role. Optional consumed link ID, recorded name, feedback and UTC creation time. |
| scope_changes | Analysis, baseline version, study and subject. Unique per finding. State, estimate snapshot, optional simulation and result version, optimistic revision. |
| scope_events | Analysis, optional version and change, event time, recorded actor, action, note and review details. |

The earlier intelligence_runs table now also holds hidden, stress, shield, owners, criteria, explain and readiness entries. The first six use the typed worker, the last is deterministic. Existing intelligence_questions and intelligence_decisions retain shared interview links and human actions. Related records are removed when the owning project is deleted. The version service never patches a scope payload. This is application-level immutability, without a database tamper-proof ledger.

Pre-upgrade SQLite copies must be at 0003. Verify integrity and project counts, migrate the new copy to 0004 and run alembic check. PostgreSQL upgrades require a verified database backup. Never downgrade a populated project to undo an installation. Restore the previous backup into a separate database.
