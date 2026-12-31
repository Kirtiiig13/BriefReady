# AI assistance and third-party software

## Authorship disclosure

OpenAI ChatGPT with Codex generated the Phase 1 source, motion design, SVG artwork, visual styles, prepared example data, API and database code, agent interfaces, Windows launcher, tests and documentation in response to the team’s specification. It executed local builds, migrations, API tests and Chromium browser tests and refined the implementation using their results. The team provided the BriefReady concept, feature names, product language, colour palette, preferred stack, Phase 1 scope and competition screenshot. The original Round 1 PDF was unavailable in this session. No PDF-specific claims were used.

The screenshots are local browser captures using example content. The logo, favicon, folded plane, document, connector curves and folder illustration are original code-driven graphics for this prototype. No stock photographs, testimonials, awards, usage totals or partner endorsements were added.

## Runtime boundary

The team supplied the Phase 2 scope and the existing Phase 1 release. ChatGPT with Codex extended the backend, migrations, evidence and conflict logic, prompt templates, provider adapters, frontend screens, styles, launcher, tests and documentation. It compared the original release, read provider documentation and ran automated checks. The team should review the generated code and all competition disclosures before submitting.

The production entry point uses HTTPX to contact the configured hosted model only on a requested check, analysis, follow-up or intelligence job. AI proposes findings and questions. Local code validates evidence, resolves answers and composes the brief. Samples on the landing page and responses from the isolated test host are prepared examples. New screenshots come from the test host. The intelligence, timeline, perspectives and propagation screenshots document Phase 3. Earlier captures are retained for context. No real provider key was used for verification.

## Dependency inventory

| Library | Purpose |
| --- | --- |
| React and React DOM | Component state, accessible controls and rendering |
| TypeScript, Vite and the React plugin | Typed development, local API proxy and production build |
| Tailwind CSS and its Vite plugin | Layout utilities and CSS processing alongside custom styles |
| Motion for React | Springs, layout transitions, magnetic buttons, modal, list and tab feedback |
| GSAP and ScrollTrigger | Sequenced transformation, conversation reveals and parallax |
| React Router DOM | Landing, editor and dashboard routes and navigation guards |
| Lucide React | Interface icons |
| Fontsource Variable | Self-hosted Inter, Space Grotesk and JetBrains Mono fonts |
| Browser Fetch API | Typed HTTP adapter with cookies and timeouts |
| FastAPI and Uvicorn | ASGI application, routing, OpenAPI and local server |
| Pydantic and Pydantic Settings | Validation, configuration and structured output schemas |
| SQLAlchemy, psycopg 3 and Alembic | ORM, PostgreSQL driver and schema migrations |
| Python sqlite3 | Local-only file-backed database option |
| pytest, HTTPX and FastAPI TestClient | API and migration integration tests |
| HTTPX and socksio | Server-side provider transport and optional SOCKS support |
| fpdf2, fonttools, Pillow and uharfbuzz | Local PDF creation, font processing and text shaping |
| Noto Sans, Arabic, Devanagari and Symbols 2 | Embedded PDF fonts with the bundled copyright and licence notice in `backend/app/fonts/LICENSE-Noto.txt` |
| pypdf | Automated PDF content checks |
| Playwright Test | Chromium browser workflows and responsive checks |

CSS perspective and SVG provide the interactive document depth. Three.js and React Three Fiber are unnecessary for these individual planar layers. There is no separate WebGL scene.

The complete frontend dependency graph is pinned in `frontend/package-lock.json`. `backend/requirements.in` describes direct dependency ranges. `backend/requirements.txt` pins the resolved dependencies and includes Windows-specific markers. The Python lock was generated with `uv pip compile --python-version 3.11 --universal --no-header --no-emit-index-url requirements.in -o requirements.txt`. Installation requires only pip.

Packages retain their upstream licences. The Fontsource packages supply font licence files. Review dependency terms and competition disclosure requirements before distributing a hosted product. Development checks used local Chromium, Playwright, Ruff and Prettier. A temporary PostgreSQL server was provided by pgserver for verification. None of those verification binaries is bundled in the archive.

## Phase 2.1 maintenance

ChatGPT with Codex implemented the local section composition, question matching, revised prompts, evidence disclosure, PDF layout, update script, documentation and regression tests. The 14-answer store example comes from the supplied demonstration. The updater uses only the Python standard library. No new runtime packages or provider permissions were added. Test results cover controlled responses and an upgrade of a disposable local workspace. The hosted model and the team's own laptop were outside this verification.

## Phase 3 disclosure

The team supplied the product concept, rollout boundaries, earlier observations and Phase 3 specifications. ChatGPT with Codex extended the existing 2.1 codebase, wrote the orchestration and schemas, migration, interaction and graph components, tests, Windows transfer helper, launcher changes and documentation. It ran automated checks in Linux and captured the test UI with Playwright. The 0.3.0 fixture responses are authored test data. No live inference quality is asserted.

The added direct runtime dependency is @xyflow/react 12.12.1 (React Flow, MIT). Its built-in attribution remains visible. npm resolved its graph and interaction dependencies into package-lock.json. The backend reuses existing pinned requirements, including Pydantic, HTTPX, SQLAlchemy and Alembic. Traversal, queues, decimal arithmetic and the SQLite backup use standard-library capabilities. No third-party graph service or new AI SDK receives data.

## Phase 4 disclosure

The team supplied the feature requirements, earlier release, Windows logs and acceptance examples. ChatGPT with Codex implemented the scope controls, migration, typed model envelopes, React components, tests, launcher updates, documentation and packaging on the Phase 3 source. It used local automation to exercise the application. No new runtime library or model subscription was introduced. The existing FastAPI, SQLAlchemy, Pydantic, Alembic, React, TypeScript, Vite, Motion, Lucide, React Flow, PDF and testing libraries remain pinned in the supplied manifests. The new Python standard library uses secrets for random links and hashlib for stored digests.

Screenshots of the command centre, readiness, client review and differences use fictional content and deterministic provider fixtures. The provider fixture is test code. It is separate from the live adapter. A team member should evaluate live wording, access permissions, performance and the intended use of project data before submission.

## Phase 5 disclosure

An AI coding assistant adapted the supplied Phase 4 source and the existing reliability fixes, wrote the interactive folder artwork and fictional walkthrough, changed React views, styles and navigation, added the dashboard endpoint, adapted provider error handling and the upgrade path, authored tests and prepared these documents. Screenshots are captures of the application using local sample data. No third-party generated result is presented as a client agreement. No live model was called during this verification. There are no new runtime libraries. The external axe-core audit tool was used only for a local scan. Existing third-party packages and their licence terms remain applicable. Package and Python manifests pin the reproducible dependency set.

## Phase 6

An OpenAI coding assistant worked from the team's supplied release. It adapted the startup check, middleware, job recovery, budgets, Vercel rewrites, fallback handling, deployment scripts, tests, upgrade path and guides. It ran local tests, including controlled provider fixtures, temporary PostgreSQL databases and a loopback HTTPS proxy. It consulted official platform documentation linked in the deployment guides. The production package contains no added runtime dependencies. Local QA used temporary PostgreSQL tools, Chromium, OpenSSL, the Node runtime and Ruff outside the ZIP. No live inference, external publication or competition submission occurred.
