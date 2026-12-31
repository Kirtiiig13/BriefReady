# DealReady scoring rules

DealReady is a deterministic planning aid. These are product defaults without statistical validation. Scores do not predict commercial outcomes. MutualLock has its own approval state. The backend reads seven positive integer weights, each from 1 through 100, from READINESS_WEIGHTS in backend/.env. The default JSON array is [25,20,15,10,10,10,10]. Restart the backend to change it.

| Measure | Weight | Credited numerator and denominator |
| --- | --- | --- |
| Clarity | 25 | Confirmed findings divided by confirmed plus unclear findings. Excludes missing items and suggestions. |
| Missing details | 20 | Settled interview questions over all questions, plus missing findings without a question and pending information lines in the denominator. An unanswered question linked to a missing finding counts once. |
| Risk mitigation | 15 | Resolved over current relevant risks, stress scenarios and perspective gaps. Mitigated, explicitly agreed, rejected or covered cases resolve their respective checks. Acknowledging a risk alone earns no credit. Scenarios linked to a Time Machine risk share its key. Every linked applicable check must be resolved. |
| Responsibilities | 10 | Explicitly agreed, in-progress or completed assignments with no missing resource, divided by all tracked assignments. |
| Acceptance | 10 | Distinct eligible confirmed requirements with a reviewed or agreed observable outcome divided by all eligible requirements. Includes objectives, deliverables, functions, integrations and non-functional requirements. Multiple tests cannot inflate coverage. |
| Dependencies | 10 | Confirmed or rejected edges over the current graph's edges. Suggestions await human review. |
| Budget & timeline | 10 | Confirmed budget and timeline roles, one half each. Edited prose and estimates cannot create evidence. |

Each contribution is the dimension weight multiplied by its coverage fraction, rounded to two decimals. The score is the nearest integer to 100 times total earned contributions divided by total applicable weights. An assessed empty set of gaps or dependencies earns its full share. An unassessed dimension earns zero and stays in the denominator. Without both current risk analyses, partial risk results only earn proportional credit when there are unresolved checks. The preview remains provisional. New graphs, risk inputs, planning edits, evidence revisions, brief revisions, saved scope versions and weight changes affect the assessment fingerprint.

Under **Adjust applicability**, enter a reason next to an irrelevant optional dimension and recalculate. Clear the reason to include it again. Clarity and missing details are always required. For example, 54 earned points with a justified 10-point exclusion gives 60. A justified exclusion never removes a critical warning.

An issue can affect different independent criteria. A vague launch date can be both unresolved wording and a missing schedule commitment. A delivery risk arising from it is a separate mitigation decision. No automatic semantic merging is attempted beyond shared IDs and question matching. A reviewer should check for residual overlaps. A criterion is a plan, never proof of a passing software test.

## Read the result

| Score | Band |
| --- | --- |
| 0–39 | Not Ready |
| 40–59 | High Uncertainty |
| 60–79 | Needs Clarification |
| 80–89 | Nearly Ready |
| 90–100 | Ready for Review only if complete and unblocked |

A provisional or blocked score of 90 or higher displays Needs Clarification. Essential delivery gaps, conflicting or high-priority open questions, critical unresolved risks, essential blocked or unassigned work, missing essential resources and a stale brief trigger blockers. A restored or amended draft needs reconciliation with the evidence. Reassess affected tools and save a reviewed version. A higher score cannot grant approval.

The preview uses current inputs. **Recalculate & save** records a point-in-time result on that analysis. Select a prior entry to compare all seven contributions. The optional explanation job has no score field and no write access to the assessment.
