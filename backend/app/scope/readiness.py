"""Explainable weighted coverage. The provider cannot write scores or blockers."""

from fastapi import HTTPException

from app.core.config import settings
from app.scope.core import AGREED, anchor, fingerprint, project_items, recent, resources, timeline
from app.services.documents import get_doc

GROUPS = [
    "Clarity",
    "Missing details",
    "Risk mitigation",
    "Responsibilities",
    "Acceptance",
    "Dependencies",
    "Budget & timeline",
]


def level(score):
    return next(
        label
        for floor, label in [
            (90, "Ready for Review"),
            (80, "Nearly Ready"),
            (60, "Needs Clarification"),
            (40, "High Uncertainty"),
            (0, "Not Ready"),
        ]
        if score >= floor
    )


def eligible(f):
    return f["category"] == "confirmed" and (
        set(f["roles"] + [f["kind"]])
        & {"deliverable", "functional", "non-functional", "integration", "objective"}
    )


def assess(db, p, r, inputs, exclude):
    items = project_items(db, r)
    studies = {k: recent(db, r, k) for k in ("time", "graph", "dual", "stress", "hidden")}
    doc = get_doc(db, r)
    if set(exclude) - set(GROUPS[2:]):
        raise HTTPException(422, "Only optional dimensions can be excluded")
    time = studies["time"]
    stress = studies["stress"]
    graph = studies["graph"]
    if time and time.inputs.get("resources", []) != resources(db, r):
        time = None
    if stress and (
        stress.options["brief"] != doc.revision
        or stress.options["time"] != str(time.id if time else "")
    ):
        stress = None
    facts = inputs["facts"]
    questions = inputs["questions"]
    tips = []
    dims = []

    def tip(target, item, text, block=False):
        tips.append(dict(target=target, id=item.get("id", ""), text=text, blocker=bool(block)))

    def dim(done, total, assessed=True):
        name = GROUPS[len(dims)]
        weight = settings.readiness_weights[len(dims)]
        reason = exclude.get(name, "")
        state = "excluded" if reason else "measured" if assessed else "unassessed"
        points = 0 if reason or not assessed else weight * (done / total if total else 1)
        dims.append(
            dict(
                name=name,
                weight=weight,
                state=state,
                reason=reason,
                done=done,
                total=total,
                points=round(points, 2),
            )
        )

    clear = [f for f in facts if f["category"] in ("confirmed", "unclear")]
    dim(sum(f["category"] == "confirmed" for f in clear), len(clear), bool(clear))
    if not any(f["category"] == "confirmed" and eligible(f) for f in facts):
        tip("requirements", {}, "Define the essential deliverable.", True)
    for f in clear:
        if f["category"] == "unclear":
            tip("requirements", f, "Clarify " + f["text"], f["kind"] == "deliverable")
    for q in questions:
        if not q["settled"]:
            tip("interview", q, q["text"], q["conflict"] or q["priority"] == "high")
    gaps = [
        f
        for f in facts
        if f["category"] == "missing" and not any(q["requirement_id"] == f["id"] for q in questions)
    ]
    for f in gaps:
        tip("requirements", f, "Resolve " + f["text"], f["kind"] == "deliverable")
    pending = [x for x in inputs["pending"].splitlines() if x and x != "None recorded"]
    for note in pending:
        tip("brief", {}, note)
    dim(
        sum(bool(q["settled"]) for q in questions),
        len(questions) + len(gaps) + len(pending),
        bool(facts),
    )
    # Exclusion can suppress irrelevant routine actions but cannot waive a critical blocker.
    hidden = studies["hidden"]
    if hidden:
        for row in hidden.result["items"]:
            if row["status"] == "proposed":
                tip("hidden", row, "Seek a client decision on " + row["name"])
    risks = {}
    risk_tips = {}
    for study, field in [(time, "risks"), (stress, "items"), (studies["dual"], "gaps")]:
        if not study:
            continue
        for x in study.result[field]:
            if x.get("coverage") == "not applicable":
                continue
            done = (
                x["status"] in ("mitigated", "agreed", "rejected")
                or x.get("coverage") == "addressed"
            )
            k = x.get("risk_id") or x["id"]
            risks[k] = risks.get(k, True) and done
            if not done:
                if k not in risk_tips or x["severity"] == "critical":
                    risk_tips[k] = (
                        study.kind,
                        x,
                        x.get("name") or x.get("phrase") or x["question"],
                        x["severity"] == "critical",
                    )
    for entry in risk_tips.values():
        tip(*entry)
    dim(
        sum(risks.values()),
        len(risks),
        bool(time and stress) or bool(risks) and not all(risks.values()),
    )
    owners = [i for i in items if i["kind"] == "owners"]
    for i in owners:
        if i["status"] not in AGREED or i["missing"]:
            tip(
                "owners",
                i,
                "Resolve ownership or resources for " + i["name"],
                i["essential"]
                and (i["missing"] or i["owner"] == "Unassigned" or i["status"] == "blocked"),
            )
    dim(sum(i["status"] in AGREED and not i["missing"] for i in owners), len(owners), bool(owners))
    covered = {
        i["requirement"]
        for i in items
        if i["kind"] == "criteria" and i["status"] in ("reviewed", "agreed") and i["then"]
    }
    targets = [f for f in facts if eligible(f)]
    for f in targets:
        if f["id"] not in covered:
            tip("criteria", f, "Review a measurable test for " + f["text"])
    dim(sum(f["id"] in covered for f in targets), len(targets), bool(targets))
    edges = graph.result["edges"] if graph else []
    for e in edges:
        if e["status"] == "suggested":
            tip("graph", e, e["explanation"])
    dim(sum(e["status"] != "suggested" for e in edges), len(edges), bool(graph))
    constraints = [
        k
        for k in ("budget", "timeline")
        if any(f["category"] == "confirmed" and k in f["roles"] for f in facts)
    ]
    for k in ("budget", "timeline"):
        if k not in constraints:
            tip(
                "interview",
                next((q for q in questions if k in q["text"].lower()), {}),
                "Confirm the project " + k,
            )
    dim(len(constraints), 2)
    missing = []
    for name, k, desc in [
        (GROUPS[2], "time", "Assess current timeline risks."),
        (GROUPS[2], "stress", "Stress test the current brief."),
        (GROUPS[3], "owners", "Identify project responsibilities."),
        (GROUPS[5], "graph", "Check requirement dependencies."),
    ]:
        if (
            name not in exclude
            and not {"time": time, "stress": stress, "owners": owners, "graph": graph}[k]
        ):
            missing.append(k)
            tip(k, {}, desc)
    if doc.answer_version != r.answer_version:
        tip("brief", {}, "Update the project brief from evidence.", True)
    v = db.scalar(timeline(p))
    if v and v.run_id == r.id and v.origin in ("change", "restored"):
        tip(
            "versions", {}, "Reconcile this draft with source evidence before relying on the score."
        )
        missing.append("reconciliation")
    targets_by_group = {
        "owners": GROUPS[3],
        "criteria": GROUPS[4],
        "graph": GROUPS[5],
        "time": GROUPS[2],
        "stress": GROUPS[2],
        "dual": GROUPS[2],
    }
    tips = [
        t
        for t in tips
        if t["blocker"]
        or (
            targets_by_group.get(t["target"]) not in exclude
            and not (GROUPS[6] in exclude and t["text"].startswith("Confirm the project "))
        )
    ]
    blockers = sum(t["blocker"] for t in tips)
    provisional = bool(
        missing or any(d["state"] == "unassessed" for d in dims) or p.version != r.project_version
    )
    score = round(
        100
        * sum(d["points"] for d in dims)
        / sum(d["weight"] for d in dims if d["state"] != "excluded")
    )
    label = level(score)
    if score >= 90 and (blockers or provisional):
        label = "Needs Clarification"
    signature = fingerprint(
        [
            anchor(db, p, r),
            inputs,
            items,
            [(s.id, s.revision) for s in studies.values() if s],
            v.id if v else "",
            settings.readiness_weights,
            exclude,
        ]
    )
    return dict(
        score=score,
        level=label,
        provisional=provisional,
        blockers=blockers,
        dimensions=dims,
        tips=sorted(tips, key=lambda t: not t["blocker"]),
        signature=signature,
        exclusions=exclude,
    )
