> Historical release notes. Use [Phase 3 Windows setup](windows-setup.md) for the current installation.

# Phase 2 implementation report

## What changed

BriefReady now connects a saved client request to provider-backed extraction and questions, deterministic quote validation, an adaptive interview, a versioned document editor and two download formats. It upgrades the original monorepo in place. It remains local. No competition submission, repository push, public URL or deployment was created.

| User action | Implementation | Important behaviour |
| --- | --- | --- |
| Save and analyse | Consent dialog, environment-selected HTTP adapter, background run and database reservation | Same project version reopens its existing run. Draft saving remains independent. |
| Follow progress | Polling, animated document scan and actual server stage names | No estimated percentage. A failed run gives a reason and can be retried. |
| Verify findings | Status counts, keyboard-selectable cards and highlighting | Explicit source wording, separate ambiguous and missing items, distinct optional suggestions |
| Interview | Priority ordering, filters, saved notes, skip, later, next and optional AI review | Changing an answer clears the checkbox. Likely conflicts stay visible until acknowledged. |
| Review scope | Local 17-section brief composed from validated facts and confirmed decisions | Empty commitments say “To be confirmed”. Suggestions, unresolved topics and working notes stay separate. |
| Edit or export | Individual section saves, revision history, clipboard, Unicode PDF and Markdown | Sections marked as user edits never update evidence. Latest current draft required for export. |
| Reopen or change | Project history and run selector | Every project version has an independent snapshot. Earlier results cannot overwrite a later project. |

## Engineering decisions

The app uses the original React, Vite, TypeScript, CSS/Tailwind, Motion and GSAP foundation. The animated landing page, sample flow, navigation, original typography, palette and existing project routes are retained. The editor's old placeholder now asks for sharing consent. Existing browser checks were adjusted for the intended transition, including entering a project name before opening the analysis dialog.

FastAPI uses a small typed orchestration pipeline. The remote model proposes domain findings, categories and questions. Deterministic code owns conservative classification checks, source matching, final projections and brief generation. This keeps repeat edits local and avoids another model call to invent missing scope. The server requests structured output and rejects invalid responses. An unverified label never replaces a quoted commitment.

Alembic adds seven tables to the two original tables. Existing sessions and projects retain their IDs. Authentication remains the Phase 1 anonymous browser cookie. The isolation check covers both the project and run. The local launcher checks dependency lock copies before reusing an installation and never overwrites a private environment file.

## Verification and limitations

The [test report](testing.md) separates baseline, automated, browser and unverified checks. The [change list](phase2-changes.md) compares file contents against the original archive. The [Windows guide](windows-setup.md) covers manual setup, launcher and tests. See [AI setup](ai-provider-setup.md) for official references and data sharing.

- No real key was supplied. Provider availability, output quality, latencies and costs are unverified. The mock is isolated from the normal entry point.
- Exact string matching establishes quotation fidelity, not semantic correctness. A nearby qualifier, implied negative or ambiguous answer can still be misunderstood. The rules for ambiguity and conflicting wording are conservative and mostly English. People must check the full text, particularly for budgets, approvals and dates.
- The title is project metadata. User edits and interviewer attestations are distinct from a verified client signature. A regenerated draft starts from evidence, with prior user edits retained in history.
- Long inputs may exceed a provider context or output budget. More than 48 proposed findings, invalid output or no usable evidence can fail a run. Screens preserve the saved project. A partially invalid set may omit unsupported items, so users should compare coverage with the original.
- The app targets one local process. In-memory limits are per workspace. There is no durable worker queue, synchronized multi-device identity, production audit or end-to-end encryption. The included fonts cover common Latin, Devanagari, Arabic and symbol characters. Unavailable PDF glyphs are shown as Unicode code points. Use Markdown to preserve other scripts.
- Project Time Machine, Dual Perspective and Ripple Effect remain sample experiences. Readiness intelligence, version comparison and mutual approvals are future work. See the [Phase 3 plan](phase3-integration.md).

## Screens from the isolated test workspace

These captures show a fictional stationery shop and controlled test responses. They illustrate the workflow and visual design. They do not measure a hosted model.

[Processing](screenshots/phase2-pipeline.png) · [Overview](screenshots/phase2-overview.png) · [Evidence](screenshots/phase2-evidence.png) · [Interview](screenshots/phase2-interview.png) · [Brief](screenshots/phase2-brief.png) · [Mobile dark theme](screenshots/phase2-mobile.png)

![An exact source quotation selected beside the findings](screenshots/phase2-evidence.png)

![Review and record a decision separately from a working note](screenshots/phase2-interview.png)
