# BriefReady API v1

Local base URL is `http://127.0.0.1:8000/api/v1`. Use [Swagger](http://127.0.0.1:8000/docs) to try the endpoints interactively. The Vite app uses the relative path `/api/v1` through its proxy.

| Method | Path after /api/v1 | Successful response |
| --- | --- | --- |
| GET | `/health` | 200 with API and database health. Queries the migrated projects table. |
| POST | `/session` | 204 with a new anonymous cookie if needed. Existing valid cookies keep their workspace. |
| GET | `/projects` | 200, an array of summaries for the current workspace |
| GET | `/workspace-activity` | 200, saved activity keyed by workspace project UUID |
| POST | `/projects` | 201, full saved project |
| GET | `/projects/{id}` | 200, one full project |
| PATCH | `/projects/{id}` | 200, updated project. Supply the last read version. |
| DELETE | `/projects/{id}?version=1` | 204, empty body. Version comparison is optional. |

The server stores only a SHA-256 digest of a randomly generated 32-byte secret, plus creation time and workspace ID. Keep the original cookie in the browser or a private session object. Do not copy its value into source code. IDs always resolve within the current workspace. An unavailable ID has the same 404 response whether it belongs elsewhere or does not exist.

The browser opens the session, then passes `X-Require-Workspace: 1` on project operations. Without that header, a direct list or create call can initialize a workspace for command-line clients. Reuse the cookie for every subsequent call. A new HTTP client without the cookie has no access to previous records. Browser writes from foreign origins are rejected. Responses are marked `no-store`.

## Request and response

```json
{
  "name": "Coastline store",
  "client_name": "Coastline",
  "description": "A small online shop",
  "original_request": "I need product pages and online payments.",
  "status": "draft"
}
```

Only a trimmed name of 1–120 characters is required. The optional client name accepts up to 120 characters. A blank client name becomes null. Description is limited to 4,000 characters and original request to 50,000. Both default to empty strings and preserve whitespace. Client-side length counters use browser string units, so emoji can consume two units. Status defaults to `draft` and accepts `active` or `archived`. Unknown fields and nulls except for client_name are rejected.

A full response adds a UUID `id`, UTC `created_at` and `updated_at` timestamps and an integer `version` starting at 1. The summary omits description and original_request. No response includes token hashes or workspace IDs.

PATCH accepts a nonempty subset of editable fields plus an optional positive `version`. Omitted fields remain unchanged. To clear optional text send `""`, or `null` for client_name. An actual change increments version. The UI includes the known version on PATCH and DELETE. A stale version returns 409.

| HTTP status | Meaning |
| --- | --- |
| 401 | The client required an established workspace but the cookie was missing or invalid. |
| 403 | Disallowed browser origin or cross-site write |
| 404 | No visible project at that identifier |
| 409 | The record changed since it was read |
| 422 | Invalid UUID, missing name, unknown field, unsupported status or other validation failure |
| 503 | Database or migration problem |

Error responses use a human-readable `detail` field. A typical response is `{"detail":"Project not found"}`.

## PowerShell smoke test

Use this against the local server. The example creates and removes only its own test project.

```powershell
$base = "http://127.0.0.1:8000/api/v1"
Invoke-RestMethod "$base/health"
Invoke-RestMethod "$base/session" -Method Post -SessionVariable workspace
$body = @{name="Demo"; original_request="Add a catalogue"} | ConvertTo-Json
$item = Invoke-RestMethod "$base/projects" -Method Post -WebSession $workspace -ContentType "application/json" -Body $body
Invoke-RestMethod "$base/projects" -WebSession $workspace
$path = "$base/projects/$($item.id)"
Invoke-RestMethod $path -WebSession $workspace
$patch = @{name="Revised demo"; version=$item.version} | ConvertTo-Json
$edited = Invoke-RestMethod $path -Method Patch -WebSession $workspace -ContentType "application/json" -Body $patch
Invoke-RestMethod "$($path)?version=$($edited.version)" -Method Delete -WebSession $workspace
```

The PowerShell session is separate from the browser.

## Phase 2 resources

All paths below use the same API v1 base and session. Use JSON bodies, preserve the workspace cookie and send the workspace header on project calls. The analysis ID is in the path so reading a historical run never silently picks up the newest run. The table uses `R` as shorthand for `/projects/{project_id}/analyses/{analysis_id}`. Replace both IDs with UUIDs from the API.

| Method and path | Request | Result |
| --- | --- | --- |
| GET /ai/status | None | 200 with provider, model, configured and problem. Local validation only. |
| POST /ai/check | None | 200 with selected, available and models. Contacts the configured catalogue without a project. |
| GET /projects/{project_id}/analyses | None | 200 with summaries ordered newest first |
| POST /projects/{project_id}/analyses | `{"project_version":1,"consent":true}` | 202 with a reserved run summary, or 200 for the same reserved or completed version |
| GET R | None | 200 with the current result, including empty arrays until publication |
| POST R/cancel | None | 200 with the result. Terminal runs remain unchanged. |
| GET R/requirements | None | 200 with current resolved findings and citations |
| GET R/questions | None | 200 with ordered questions, answer state, conflict and follow-up information |
| PATCH R/questions/{question_id} | `{"sequence":8,"state":"answered","text":"Razorpay","client_confirmed":false,"reviewed":false}` | 200 with the updated result. The decision remains a note without confirmation. |
| POST R/questions/{question_id}/follow-up | `{"sequence":9,"consent":true}` | 200 with the reviewed result. This invokes AI for a previously unchecked root answer. |
| GET R/brief | None | 200 with the current draft metadata and all saved revisions |
| POST R/brief/generate | `{"sequence":10}` | 200 with a new evidence-based revision appended |
| PATCH R/brief | `{"sequence":11,"sections":{"Budget":"Discuss at the next meeting"}}` | 200 with an edited revision. Unspecified sections remain unchanged. |
| GET R/brief/export?format=pdf&revision=3 | Optional format of pdf or md. Optional latest revision guard. | 200 with application/pdf or text/markdown and an attachment filename |

**Always read the latest sequence from the result.** Example numbers in the table are illustrative. A run's sequence changes during processing and on edits. It is independent of the parent project's version and the brief's revision number. A stale sequence returns 409. After an ambiguous network failure fetch the resource again before repeating a write.

### Response structure

- A summary includes id, project_id, project_version, provider, model, status, outdated, error, sequence, created_at and updated_at. Poll while the status is queued, reading, extracting, classifying, validating, questions or brief. Terminal states are completed, failed, cancelled and outdated. A previously completed run can also carry `outdated=true` after an edit. Failed asynchronous work returns a terminal snapshot with a safe error message on the next GET.
- A full result adds original_request, findings, questions and brief. Before completion the last three are empty arrays and a null brief. The server snapshots request text when reserving a run. No changed project is silently reanalysed.
- A finding has a stable UUID, category, initial_category, kind, text, initial_text, optional warning and evidence. Categories are confirmed, unclear, missing and suggested. Evidence contains requirement_id, source_type (request or answer), source_version, optional answer_id, quote, start, end and client_confirmed. An exact quote is evidence for wording. Use the resolved category and conflict state before interpreting it as a commitment.
- Each question has an id, requirement_id, optional parent_id, text, category, priority, state, latest answer, previous_text when available, conflict, settled, followup_note and reviewed_version. Priorities are high, medium and low. Use `{"sequence":8,"state":"later"}` or `{"sequence":8,"state":"skipped"}` without text for an unanswered question. A saved answer may be edited. Text is required for answered and capped at 2,000 characters. After saving a replacement, resubmit the exact saved text with reviewed true and the latest sequence to explicitly clear a conflict. Review and client confirmation are independent.
- A brief has revision, needs_update and newest-first revisions. Each revision includes version, origin (generated or user), edited section labels, sections and created_at. Patch exact section keys from the latest response. Each edit needs 1–12,000 characters per changed section and a total draft size up to 260,000 characters. Updating answers blocks edits and export until regeneration. An outdated project blocks further analysis mutations and downloads on that historical run.
- In addition to workspace errors above, 422 covers invalid input, 429 covers local/provider rate limits, 502 covers rejected or malformed upstream responses, 503 covers configuration or availability issues and 504 indicates timeout for synchronous calls. Check the terminal status for failures after a 202. The application never returns a raw provider error body.

The schema for every typed operation is also available at [OpenAPI JSON](http://127.0.0.1:8000/openapi.json). See [AI configuration](ai-provider-setup.md) before submitting confidential text.

## Additive response fields in 2.1

The result contains original and current classification. Each finding exposes `original_kind` from the stored extraction, `kind` for the current primary class and `roles` for its other uses. A single answer can be both a feature and an integration. Exact citations keep their original offsets. In the latest document, `brief.sources` maps each eligible section name to a list of objects with `requirement_id` and nullable `question_id`. Resolve these against the same response's findings and questions. Edited fields, mismatched older content and stale answers do not receive live evidence links. Earlier revisions remain textual snapshots. Generation uses the existing endpoint, writes one new revision and never contacts a model.

## Project Intelligence · 0.3.0

Use the same R as above. Let I be R/intelligence and S be I/{study_id}. Get the current sequence from GET R and revision from GET S. Each request body is JSON, except Cancel which needs no body. Use the browser session cookie. The generated Swagger group is Project Intelligence.

| Method and path | Input | Success |
| --- | --- | --- |
| GET I | None | 200 newest-first summaries with counts, stale, saved, highest, label, status, error and revision |
| POST I | sequence, consent true, kind time, dual, graph, simulation or all. Optional regenerate and unique time stages. | 202 array of newly queued or reused summaries |
| GET S | None | 200 summary, options, facts, questions, links, events and typed result |
| POST S/cancel | None | 200 current summary. Leaves terminal results alone |
| PATCH S/review | sequence, revision, subject, action and optional note, relation, reverse | 200 revised study |
| POST S/question | sequence, revision and subject | 200 question_id and reused. Read GET R again to refresh sequence |
| POST S/agreement | sequence, revision, subject, action agreed, confirmation true and a separate client note | 200 refreshed core analysis with answer |
| POST S/save | sequence, revision | 200 saved study. Non-simulation results are already saved |
| POST S/discard | sequence, revision | 204 for a simulation. Removes it from accessible history |
| POST S/apply | sequence, revision, confirm true and request containing the complete new text | 200 updated project. Requires a changed request and current simulation |
| GET R/deliverables | None | 200 revision and items. Unsaved default has revision zero |
| PATCH R/deliverables | sequence, checklist revision and complete items array of label and done (boolean) | 200 latest checklist |

Risk actions are acknowledged, mitigated (reason required) and open. Gap actions are proposed (note required), rejected and open. Link actions are confirm, reject, restore and edit. Editing requires a relation and explanation in note. Optional reverse swaps endpoints. A review subject is the corresponding result ID. A simulation question uses its zero-based index encoded as a string. Interview responses include sources with origin, study_id, subject, requirement_ids and created.

Example simulation body below uses illustrative IDs and counters. Replace them with the latest source graph ID, graph revision, core sequence and an eligible source node ID. Extra effort is optional.

```json
{
  "kind": "simulation",
  "consent": true,
  "sequence": 9,
  "simulation": {
    "graph_id": "16801f89-2830-41bc-8e3c-efe07d2c5271",
    "graph_revision": 5,
    "target": "abf8f31e-a585-4f94-be86-ab0af927251a",
    "change": "add",
    "description": "Support separate reviewer permissions.",
    "include_suggested": true,
    "estimate": { "hours": 16, "rate": 500, "currency": "INR", "capacity": 8 }
  }
}
```

Change values are add, remove, modify, constraint, deadline and integration. Instead of total hours, provide tasks with node, low and high. Each task must be unique and reachable. Choose a core node other than an unconfirmed AI suggestion. The target of an addition is the existing requirement it connects to.

Poll GET I during queued, reading, analysing, validating and saving. Open GET S when completed. Failed, cancelled and outdated states include a safe explanation. A completed study may become stale later. Nonexistent or foreign resources return 404. A stale sequence, job slot, result revision or source returns 409. Invalid references or inputs return 422. Local per-workspace limits return 429. A missing provider setup can return 503. Async provider failures appear on the job. Refresh the relevant core, graph and study before retrying a mutation.

## Scope controls · 0.4.0

Use the same workspace cookie and project/analysis pair as the existing intelligence endpoints. The private prefix below is /api/v1/projects/{project_id}/analyses/{analysis_id}/scope. The combined read model intentionally consolidates list and history reads. Every private write includes the latest integer analysis sequence. Refresh it after saving. Acknowledgements return id, status and optional question_id unless otherwise specified. Open Swagger for the exact typed request shapes.

| Method and suffix | Purpose and additional body |
| --- | --- |
| GET (prefix itself) | Dashboard with facts, selected brief preview, events, version and approval history, latest baseline, jobs, items, risks, changes, live readiness and saved assessments |
| POST /assess | Save a deterministic assessment. Optional exclusions maps a dimension label to a reason. |
| POST /jobs | Returns 202. Set consent true and kind hidden, stress, owners, criteria, shield or explain. Optional regenerate, missing_only, version_id and request. Shield requires the message and version. Poll the dashboard. |
| POST /jobs/{id}/cancel | Cancel queued or running work. A request already sent can consume credits. |
| PATCH /jobs/{id}/review | Subject, job revision and permitted action. Supply note for mitigation, requirement for relinking or owner for assignment. Question returns the shared interview ID. |
| POST /items or PATCH /items/{id} | Validated ItemData under data. Edits need item revision. Explicitly agreed states require confirm true and record. |
| POST /versions | Actor, reason, parent (latest version UUID or empty), explicit confirm, optional priorities, omission list and permitted extras. |
| GET /compare?left={id}&right={id} | Project-scoped structured differences. |
| POST /versions/{id}/restore | Actor and explicit confirm create a new draft. |
| POST /versions/{id}/approve | Actor and explicit confirm record the freelancer decision. |
| POST /versions/{id}/links | Optional hours. Returns link ID, one-time raw token and expiry. Replaces earlier active links. |
| POST /links/{id}/revoke | Close one review capability. |
| GET /versions/{id}/export?format=pdf | Approved snapshot download. Use md for Markdown. |
| POST /changes | Study ID, subject, requested_by, reason, wording, operation, optional target, delivery and simulation_id. |
| PATCH /changes/{id} | Revision, actor, status, optional note and simulation_id. Acceptance and application require confirm true. Applied retries return the existing outcome. |

Separate public routes use POST bodies to keep credentials out of access paths. They do not accept a project ID. POST /api/v1/review/open takes token. POST /api/v1/review/respond takes token, version_id, actor, decision (feedback, changes or accept), optional feedback and confirm. Feedback and change requests require text. Acceptance requires confirm true. The response is PublicView. The server returns 404 for unknown references, 409 for stale decisions, 410 for expired or consumed links, 422 for invalid bodies and 429 for throttling. Do not put live tokens in screenshots or support reports.

## Activity response in 0.5.0

After establishing a session, GET `/api/v1/workspace-activity` returns an object keyed by project UUID or `{}` for an empty workspace. It does not trigger an assessment or inference. For example, the value for a draft project could be

```json
{
  "description": "Storefront launch",
  "analysis": null,
  "state": "draft",
  "score": null,
  "assessed": null,
  "blockers": null,
  "scope": null,
  "approved": null,
  "approvals": 0,
  "pending": 0
}
```

The description is truncated to 118 characters. Analysis is the latest run UUID. State reflects the run or `outdated` when its input version differs. A saved score, assessment timestamp and blocker count are nullable snapshots of a completed readiness study on a matching run. Pending counts active changes for the corresponding run. Scope is the newest scope number, approvals is the count for that scope and approved is the last fully acknowledged version. A new draft can coexist with an earlier approved baseline. No token or full request is included.

## 0.6.0 production boundary

GET `/api/v1/live` returns `{"status":"ok"}` whenever the route runs. GET `/api/v1/health` checks database access, Alembic 0004, projects and scope versions and returns 503 on a failed check. Neither probe uses AI. The response remains `{"status":"ok","database":"connected"}` when ready. During closed bootstrap these are the only available application paths. Swagger and OpenAPI remain available locally.

All production writes require the matching Origin. An untrusted site, absent Origin on a write, or cross-site fetch metadata yields 403. Create a workspace via POST `/api/v1/session` before project access. Keep credentials on owner requests. Review endpoints omit cookies. A request over 1 MiB on a write yields 413. Responses carry `X-Request-ID` and no-store. The application never needs a client's raw cookie or review link for a support report. See [security review](security-review.md).
