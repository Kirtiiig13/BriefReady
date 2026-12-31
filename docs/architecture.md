# BriefReady architecture · Phase 6

The saved project and the product demonstration have separate data paths. Nothing in the example UI consumes an editor’s request or changes its status.

## Runtime

```mermaid
flowchart TD
    Browser[React app] --> Tour[Landing page and example]
    Tour --> Fixture[Prepared example in sample.ts]
    Browser --> Workspace[Workspace routes]
    Workspace --> Client[Typed Fetch client]
    Client --> Proxy[Vite proxy on loopback]
    Proxy --> API[FastAPI v1 routes]
    API --> Session[Resolve workspace cookie]
    API --> Validate[Pydantic request validation]
    Session --> Query[Workspace-scoped SQLAlchemy queries]
    Validate --> Query
    Query --> Store[(PostgreSQL or local SQLite)]
    Migrate[Alembic 0001 through 0004] --> Store
```

React Router serves `/`, `/app`, `/app/projects`, `/app/new`, `/app/projects/:projectId`, `/app/settings` and `/app/projects/:projectId/preflight/:analysisId`. Section links use ordinary anchors. The light/dark preference is stored in localStorage. Project data is kept out of browser storage, analytics and query strings.

A first workspace request opens the anonymous session. The browser client serializes initialization using a shared promise and the Web Locks API where available. It then sends credentialed requests with `X-Require-Workspace: 1`. The server rejects a missing or invalid cookie in this mode so the UI cannot silently save a project to a different anonymous workspace. The client sends the last seen version for edits and deletes.

The list API returns summaries ordered by most recent update. The dashboard shows five by default. Search and filters operate on all returned summaries, without another request. For larger workspaces, add server-side pagination, indexed search and status filtering behind the client adapter. There is no synthetic activity feed.

## Code ownership for two contributors

| Area | First contributor | Second contributor |
| --- | --- | --- |
| UI | Routes, workspace components, interaction states and responsive tests | Review API error states and data handling |
| Domain | Maintain `frontend/src/types/project.ts` and the presentation layer | Own Pydantic schemas, endpoints, agent contracts and database revisions |
| Shared | Test user journeys against the API | Run migrations and API tests against both databases |

Agree on a response example and error behaviour before changing the contract. Coordinate Alembic revisions on one branch to avoid divergent migration heads.

## Persistence

| Entity | Stored columns | Invariants |
| --- | --- | --- |
| workspaces | UUID id, unique token_hash, created_at | The stored hash represents a random bearer token. The workspace ID is never accepted from form data. |
| projects | UUID id, workspace_id, name, client_name, description, original_request, status, created_at, updated_at, version | Required owner FK with cascade on database deletion. Indexed by workspace and update time. The database checks status. SQLAlchemy checks concurrent writes using version. |

All application timestamps are UTC. SQLite runs with foreign key enforcement. Sessions are scoped to one request and close on error. Uvicorn logs errors by exception type. SQLAlchemy hides bound values. Never log request bodies, tokens, database URLs or model responses. The workspace cookie is host-only, HttpOnly, SameSite Strict and time-limited to 365 days. The database applies the same lifetime. Expiration does not automatically purge records. This phase has no cross-device identity, backup service, expired-workspace cleanup or account recovery.

## Motion and accessibility

GSAP owns the paper assembly, scanning sequence, entrance choreography, scroll-triggered reveals, message emphasis and wave parallax. Its contexts and media matchers are reverted on teardown. Motion owns a separate tilt wrapper, cursor springs, magnetic CTA wrapper, route changes, layout highlights, dialog and toast states. CSS handles the underlying button fill and pointer-independent hover styling. The paper stack uses CSS perspective, translateZ and original SVG art. This keeps the document readable without a 3D runtime.

The demo is usable at rest. Reduced-motion mode skips hero choreography and pointer effects, disables CSS animation and smooth scrolling, and suppresses Motion’s layout transforms. Short opacity changes can remain. No wheel events are cancelled. Native dialog, labelled inputs, focus outlines, button states and live status regions support keyboard use.

## Phase 2 storage and execution

Alembic 0002 adds seven tables. Every route starts from the cookie workspace and a scoped project lookup. A run is selected using its UUID, project UUID and workspace UUID together. Child lookups are constrained to that run. Deleting a project cascades through its analysis records.

| Table | Identity and provenance |
| --- | --- |
| analysis_runs | UUID, project, workspace, title, project version, exact original request, provider and model, status, error, timestamps, optimistic sequence, answer version, unique project/version reservation |
| requirements | UUID, run FK, order, initial category, kind, source text or gap label and possible warning |
| evidence_references | UUID, run and requirement FKs, optional answer FK, source kind, source version, quote, start and end |
| clarification_questions | UUID, run and requirement FKs, optional parent, position, text, priority, category, state, conflict and last review marker |
| clarification_answers | UUID, run and question FKs, append-only version, answer, confirmation and review flags |
| generated_briefs | UUID, unique run FK, latest revision and answer version |
| brief_revisions | UUID, document FK, unique revision number, source answer version, section map, edited names, origin and creation time |

Revision 0001 stays intact. A separate immutable text snapshot lives on each run. Any project change increments its optimistic version and makes earlier results read-only. The UI routes each run to `/app/projects/:projectId/preflight/:analysisId` and polls at 750 ms while running. Very short stages may complete between polls. No timer invents percentages.

```mermaid
flowchart TD
    Consent[Save and consent] --> Reserve[Authorize and reserve version]
    Reserve --> Worker[Local background worker]
    Worker --> Extract[Structured extraction]
    Extract --> Classify[Local classification]
    Classify --> Validate[Match exact evidence]
    Validate --> Ask[Questions for open decisions]
    Ask --> Publish[Save analysis and initial brief together]
    Publish --> Interview[Interview and optional follow-up]
    Interview --> Resolve[Resolve evidence and conflicts]
    Resolve --> Brief[Append brief revision]
    Brief --> Export[Edit, copy or download]
```

The run reserves one slot per project version. An existing active or successful reservation is reused even after model configuration changes. On failure or cancellation the slot is released. Background work advances the persisted status between steps. The worker releases database connections during provider calls, checks project version at each transition and writes the validated findings and first brief in a transaction. A per-run SQLAlchemy sequence detects competing writes. If a process dies, a later read or retry releases an abandoned reservation after the configured runtime plus five seconds. Cancellation prevents publication of a cancelled result. It cannot undo a provider request already sent.

### Agent handoff

- `StructuredProvider` and `PreflightPipeline` remain the adapter and review boundaries. `agents/intake.py` defines typed extraction, question and answer-review envelopes. Unknown fields, oversized values and invalid enum values fail validation. The remote provider has no tool access.
- The extractor asks for atomic findings, domain kind, initial category, quote, zero-based occurrence and conflict indicator. The classifier conservatively downgrades vague wording and model-flagged conflicts. A further guard sends some negations and competing numbers for review.
- The validator locates the requested occurrence, allowing overlapping matches. It uses exact strings, without Unicode normalization, and discards unsupported quotations. It renders the source phrase itself for confirmed or unclear records. No model label can append a hidden deliverable to that phrase. Missing and suggested items have no original quotation. Empty or suggestion-only output fails.
- The clarification agent sees the open issues and request. It drops invalid indexes, fills unanswered gaps with local question templates, sorts by priority and groups closely matching questions for new runs. Aliases fold into one requirement with the union of their original citations. The system permits up to 48 initial items and 64 total questions. A user can request one additional review per saved root answer version. Follow-ups cannot recursively request further questions.
- The resolver recomputes from immutable facts and the latest answer per question. Confirmation is a user attestation. Unconfirmed, conflicting or still-vague answers remain unsettled. Competing revisions, common inconsistent numeric values and certain contradictory wording are flagged. The optional provider review considers the wider interview. These checks can miss semantic contradictions or flag harmless edits.
- The brief generator assembles a deterministic 17-section draft. The title comes from the saved project. The overview uses a supported objective, deliverable or feature. The editor labels user changes and saves a separate revision on each write. Generation starts again from evidence. User edits remain in history and never alter confirmed findings.

### Character offsets

A reference uses zero-based Unicode code point offsets with an exclusive end. Python verifies `source[start:end] == quote`. In the frontend `Array.from(source).slice(start, end).join('')` counts code points instead of UTF-16 units. The UI compares the result again before highlighting. Combining marks stay distinct. For an answer the reference covers the exact saved text, from zero to its Python length. Version numbers are scoped to the request or answer and the answer UUID disambiguates independent questions.

### Delivery limits

One local API process owns the in-memory rate window and overlapping follow-up guard. Job status and results are persistent. This release has no distributed queue or automatic resumption. Browser history responses include all revisions. Add paging for large datasets. Use a durable queue, shared quotas and load testing before running multiple workers. See [provider configuration](ai-provider-setup.md) for privacy and timeout policy.

## Hosting preparation only

The frontend has a Vite production build and SPA fallback rules for workspace routes in `vercel.json`. The backend is a standard ASGI app. No deployment was created. The local SQLite file must stay local.

For a later release, build `frontend` with `npm ci` and `npm run build`, and use `dist` for static hosting. On a backend service such as Render, set the root to `backend`, install the pinned requirements, run `python -m alembic upgrade head` once per release, then run `python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT`. Use managed PostgreSQL, secret injection, HTTPS, `APP_ENV=production`, `COOKIE_SECURE=true` and an exact HTTPS origin list.

The local Vite proxy is not part of the static build. Route `/api` through a reviewed same-origin reverse proxy or use same-site HTTPS custom domains with a credentialed API base. Unrelated default hosting domains do not suit these Strict cookies. Before external exposure add verified accounts, retention controls, quotas, durable rate limiting, hardened proxy and host settings, backup and restore tests, and an application security review.


## Phase 2.1 regeneration

The new `agents/questions.py` handles question intent and conservative matching. `agents/decisions.py` evaluates individual clauses and signals possible incomplete decisions. The latest saved decision, initial kind and question category all inform section placement. `services/composition.py` assembles sections and source identifiers locally. No new provider, inference step or schema migration is required. The API derives evidence links on read only for the latest matching section with unchanged answers. The client hides links for earlier revisions, stale documents and edited fields. The original request and interview remain available for manual inspection. Deduplication is applied before new findings are published. The updater leaves old records intact.

## Phase 3 processing

The Project Intelligence tab in a completed preflight mounts a lazy component. The dependency canvas loads on demand. The same scoped API and consent boundary serves every intelligence job. See the [innovation architecture](innovation-architecture.md) for data flow, review states, graph semantics, process limits and billing boundaries. The [database schema](database-schema.md) describes the four additive tables and the versioned JSON documents. The old diagrams above cover the core workflow.

## Phase 4 scope controls

The new frontend modules live under frontend/src/scope. Command extends the lazy intelligence centre. It retrieves the scoped dashboard, polls active jobs, refreshes current data after a write and opens the selected interview question, graph, risk, requirement or version. Review is a separate /review route with its own credential-free client. The server treats the public router separately from Pair-scoped authorisation.

The private flow uses app/scope/api.py for routing. core.py projects agreed items, versions.py snapshots scope and compares versions, changes.py enforces transitions, review.py handles client capabilities, and readiness.py computes evidence coverage. agents.py and jobs.py plug six structured AI tasks into the existing provider and background worker. The original /intelligence API filters out the new study kinds to retain its response contract. A time study includes outstanding resources and becomes stale when those inputs change. The core analysis does not run again on an assignment edit.

The private dashboard includes history and full snapshots for the local demonstration. Large workspaces should add cursor pagination and lazy detail queries. Read the [integration guide](phase4-integration.md) and [production preparation](production-preparation.md).

## Phase 5 integration

The landing route contains two deliberately offline examples. SampleLab steps use fictional shop data. The interactive illustration is DOM and SVG with a CSS perspective transform. Native scrolling stays in charge. The workspace loads on demand. QuickFind dispatches a local navigation event to the mounted preflight, which handles dirty state before switching tools. Navigation cannot start a paid study. The intensity of motion follows OS preferences. See [motion design](motion-design.md).

Project summaries use the existing list plus a read-only activity request. The server queries only the session owner, ranks the latest runs and joins saved scores to matching project revisions. Scope approval stays independent of score. The graph loads separately from the analysis pages. A simulation is a separate study bound to a graph version. Reopening its failure record can reconstruct the submitted form for a new consent check. Applying a change has its own review and version flow. Rate arithmetic uses explicit numeric input and stays separate from generated narrative.

Presentation preferences belong to the browser. Server history, decisions and working documents belong to the workspace. The v0.5.0 release uses Alembic 0004, so upgrading a current Phase 4 installation requires no schema delta. The private transfer helper runs outside the HTTP service. See [Windows setup](windows-setup.md). Never serve a backup directory.

## Phase 6 hosting

The production browser sends the same relative paths as local Vite. Vercel forwards `/api/:path*` to one Render service. HTML fallback is limited to `/review` and workspace routes. Render runs one Uvicorn worker. A process budget supplements session limits. Deadlines and persisted job state let the service release expired reservations on reads and during a periodic sweep. Pending work is never automatically rebilled. SQLAlchemy uses psycopg and a bounded PostgreSQL pool. A transaction-scoped advisory lock serialises Alembic upgrades. Both local and production databases stay at 0004.

Review credentials are consumed from the URL fragment in the browser. The client submits them in a JSON body without workspace cookies. Static assets and the illustrative sample do not require a working inference service. See [deployment order](deployment-guide.md).
