# Project Intelligence architecture

## Boundaries

The landing samples never call a provider. The live tab is mounted on a completed core analysis. Its fetch client uses the existing Vite proxy, credentials and workspace header. The server derives the workspace from the anonymous cookie, scopes project and analysis together and resolves every study within that analysis. A client-supplied workspace identifier is never authoritative.

`app/services/studies.py` resolves current facts, interview answers and pending items into `IntelligenceInput`. Request quotes and answer quotes must match the exact original string, zero-based Unicode code point offsets, source version, active answer and requirement. References are rechecked before inference. Only local indices go into extraction roles. Each returned index must resolve to an authorised source. The server sets identifiers, provenance and initial review state. A source citation supports the underlying statement. Future consequences and inferred intentions remain hypotheses.

## Execution and cost

| Action | Provider work on a cache miss | Local work |
| --- | --- | --- |
| Time Machine | One constrained risk response | Resolve stage, evidence and related questions, compute pending and highest severity |
| Dual Perspective | One response with client and freelancer roles and reconciliation | Check distinct readings, show only recorded facts as shared scope |
| Dependency graph | One structured dependency response | Validate bounds, endpoints, connectivity, deduplicate exact edges, create graph |
| Simulation | One qualitative explanation | Traverse selected graph, identify paths and deliverables, calculate estimate using Decimal |
| Review, checklist, history, add to interview, brief generation and export | None | Write or project the evidence and review history |

Run all queues time, dual and graph in order. It never starts a change simulation. Provider retries are bounded separately. A nullable unique slot reserves one pending job per core analysis and kind. Repeated equivalent active requests share a slot. The latest completed current result with matching options is reused unless regeneration is requested. Changing the configured model alone does not force regeneration. Saved metadata identifies the original provider and model. A changed answer invalidates all related tools conservatively. A different project version makes the original core run historical.

`queued → reading → analysing → validating → saving → completed` records actual work. Polling may skip short stages. A cancelled, failed or outdated run releases its slot. A cancellation blocks publication at subsequent checkpoints. The provider may already be processing the request and may charge for it. Running tools share a two-worker semaphore per API process. The existing workspace rate window applies to each new job. BackgroundTasks is local to one Uvicorn process. After interruption, stale reservations expire on access after the run timeout plus 15 seconds, with triple run time allowed for the sequential queue. A distributed queue, shared rate limiter and durable worker recovery are future hosting work.

## Interpreting changes

`app/services/ripple.py` uses breadth-first traversal and one predecessor for each newly visited node. Each component is visited once even when paths converge or form cycles. The edge direction displayed in the relationship inspector follows the original assertion. Highlighted propagation arrows follow the actual affected path.

| Stored assertion | Propagation |
| --- | --- |
| A requires B or depends on B | Changing prerequisite B can affect dependent A |
| A affects or enables B | A to B |
| A conflicts with B | Both directions |
| A requires testing or security review B | A to review task B |

Only active links participate. An optional switch excludes suggestions. A user-added proposal connects to the chosen anchor, which becomes its first direct impact. Removal flags incident active links for review. Modify, constraint, deadline and integration scenarios start at their selected requirement. The interpretation agent can suggest further work, testing, security implications and questions. It cannot change the calculated reachability. A named dependency in prose never becomes a confirmed node automatically.

An estimate accepts total extra hours or one low/high range per reached node. Entering neither leaves the numbers empty. The server sums each entered task once, multiplies hours by the optional rate, divides by optional daily capacity and rounds each output to two decimals, half up. Effort days describe workload. No calendar conversion is attempted. Hours and rates supplied as numeric estimate fields are excluded from provider messages. Text you type in a change description or interview is still shared with the selected provider.

## State and safety

Risk acknowledgement is visible and leaves the risk pending. Mitigation requires a reason. Reassessment creates a new snapshot with fresh review statuses. A selected comparison is a proposal. Only a separately entered and attested client decision can enter the existing interview as a confirmed answer, subject to ambiguity and conflict checks. There is no authenticated signature. Review of a graph link never changes requirement confirmation.

The shared question action reuses exact or conservatively equivalent prompts. Each origin includes tool, study, subject and relevant requirement IDs. New questions create a separate missing decision and flag the generated brief for renewal. This preserves the original requirement and avoids overwriting confirmed scope. Edited graph relationships invalidate linked simulations. Replacing the graph blocks application of simulations based on its previous version. Saving or discarding a simulation has no effect on the request. Only an explicit Apply with a reviewed full request can update the project. The change, prior text and new text are recorded together.

## Limits and UI

There are up to 112 source facts, 12 risks or gaps per result, 2–12 stages, 16 new dependency nodes, 96 links and 32 effort ranges. Traversal rejects graphs over 144 nodes. Context above 320,000 characters is rejected locally. Providers may have smaller token windows. Typed envelopes, quote checks and numerical pattern filters reduce unsupported output. They cannot guarantee relevance or catch every paraphrase. Human review remains necessary.

The centre and React Flow canvas are lazy-loaded. Motion manages entry and comparison transitions. CSS handles staged graph highlights and pulses. The graph uses distance-based layout and a text list with keyboard selection. Fitting, filtering, zoom, node dragging and pan change the current view. Layout positions reset on reload. Review decisions and simulations persist on the server. No live tool uses the sample data module.
