# ScopeDNA versioning and changes

A project version belongs to a saved request. An analysis tracks its source version, answer version and concurrent edit sequence. A brief has numbered document revisions. ScopeDNA adds a separate monotonically numbered series across the project. A saved version points to the source run, project, document revision and optional parent. Recording a version is a deliberate action.

The insert-only service stores a private snapshot of source wording, classified evidence and questions, priorities, checklist, sections, planning items and study references. A separate server projection contains the exact client-facing sections. Open questions and pending decisions cannot be omitted through the selection form. Review every shared line, including user edits. Notes, provider details, unagreed work and internal study records stay outside that projection. The raw checklist is private. Transfer agreed deliverables into the client-facing brief before freezing.

## Compare and restore

Compare any two versions of the same project, in either direction. The server compares keyed requirement text, classifications, priorities, owners, tests, checklist, deliverables, brief sections, source and shared sections. The UI supports side-by-side and unified display, search and filters. A requirement keeps its ID across edits within a run. An independent new extraction generates new IDs, so similar wording may appear as a removal and addition. Deliverable renaming also appears as removal and addition. Section text is compared as a whole.

Restore copies the chosen snapshot and its sharing selection to a new draft with a parent link, writes a new user-edited brief revision and invalidates old studies and readiness. Historical evidence, current source, interview and working task board remain independent. Inspect the restored version before any later regeneration, which reconstructs a document from current evidence. Check sharing choices on each manual freeze. New manual views can include new selections. A frozen amendment remains in the scope history of that analysis.

## ScopeShield and change requests

The server checks exact message excerpts and valid shared baseline line references. A new or uncertain item may have no baseline match. A model interpretation can be wrong even if the quote is valid. The seven available classifications cover in-scope work, clarification, possible additions, modifications, removals, contradictions and insufficient information. Nothing is automatically billed or promoted.

The request starts as a draft. Move to under review, optionally seek clarification and return to review, then propose and accept. Rejection and supersession are terminal. Applying requires a separate explicit confirmation. A current saved simulation can be attached before acceptance. Each accepted request is applied at most once. Record the reviewer, requested-by name, reason, actual wording and optional impact. Group interdependent work in one reviewed amendment where appropriate. Approval of another baseline requires a fresh comparison.

An applied change adds, modifies or removes a structured requirement and creates a new scope draft with an explicit amendment overriding the prior text. Exact prior terms remain available for context. The main draft shows the change in Scope boundaries. The source request and earlier approvals never change. The active source and latest working version must still match the comparison baseline. If a new draft or source intervened, reconcile and approve the latest draft, then recompare. After one application, review and approve the new scope before applying a second request. Recheck the affected tools. The amended scope becomes the baseline only after fresh approval by both roles.
