"""A linked graph is an engineering model, not evidence of client approval."""

from collections import defaultdict, deque
from decimal import ROUND_HALF_UP, Decimal
from uuid import uuid4

from app.schemas.intelligence import Dependencies, Edge, Estimate, ImpactReport, Simulation, Trace


def uid():
    return str(uuid4())


def build_graph(facts: list[dict], model: Dependencies):
    nodes = [
        Trace(
            id=f["id"],
            label=f["text"],
            kind=f["kind"],
            category=f["category"],
            provenance="analysis",
            deliverable="deliverable" in f.get("roles", []),
            reason=f["warning"] or "",
        ).model_dump()
        for f in facts
    ]
    nodes.extend(
        Trace(id=uid(), category="suggested", provenance="ai", **extra.model_dump()).model_dump()
        for extra in model.extra
    )
    if len(nodes) > 144:
        raise ValueError("Graph limit exceeded")
    seen = set()
    edges = []
    for e in model.edges:
        if e.source == e.target or max(e.source, e.target) >= len(nodes):
            raise ValueError("Invalid relationship")
        key = (e.source, e.target, e.relation)
        if key in seen:
            continue
        seen.add(key)
        a, b = nodes[e.source], nodes[e.target]
        edges.append(
            Edge(
                id=uid(),
                source=a["id"],
                target=b["id"],
                relation=e.relation,
                explanation=e.explanation,
                status="suggested",
                provenance="ai",
                requirements=[n["id"] for n in [a, b] if n["provenance"] == "analysis"],
            ).model_dump()
        )
    # Every model addition must be connected to at least one source component.
    reached = {f["id"] for f in facts}
    for _ in model.extra:
        for e in edges:
            if e["source"] in reached or e["target"] in reached:
                reached.update((e["source"], e["target"]))
    if len(reached) != len(nodes):
        raise ValueError("Unanchored suggestion")
    return {"nodes": nodes, "edges": edges}


def traverse(nodes, edges, root, include_suggested=True):
    """Follow outgoing effects, reverse prerequisite arcs, symmetric conflicts."""
    ids = {n["id"] for n in nodes}
    if root not in ids or len(nodes) != len(ids) or len(nodes) > 144 or len(edges) > 96:
        raise ValueError("Invalid graph")
    adj = defaultdict(list)
    for e in edges:
        a, b = e["source"], e["target"]
        if a not in ids or b not in ids or a == b:
            raise ValueError("Invalid endpoints")
        if e["status"] == "rejected" or (not include_suggested and e["status"] != "confirmed"):
            continue
        if e["relation"] in {"requires", "depends on"}:
            a, b = b, a
        adj[a].append((b, e["id"]))
        if e["relation"] == "conflicts with":
            adj[b].append((a, e["id"]))
    queue = deque([root])
    levels = {root: 0}
    paths = {}
    while queue:
        src = queue.popleft()
        for nxt, edge in adj[src]:
            if nxt not in levels:
                levels[nxt] = levels[src] + 1
                paths[nxt] = edge
                queue.append(nxt)
    return levels, paths


def effort(estimate: Estimate, affected: set[str]):
    """Sum distinct task inputs only. Leave fields empty when the denominator or rate is absent."""

    def D(x):
        return Decimal(str(x))

    def values(nums):
        return [format(n.quantize(Decimal(".01"), rounding=ROUND_HALF_UP), "f") for n in nums]

    if estimate.tasks:
        if any(t.node not in affected for t in estimate.tasks):
            raise ValueError("Use one estimate per affected node")
        hours = [sum(D(getattr(t, key)) for t in estimate.tasks) for key in ("low", "high")]
    else:
        hours = [] if estimate.hours is None else [D(estimate.hours)]
    return dict(
        hours=values(hours),
        cost=values([h * D(estimate.rate) for h in hours]) if estimate.rate is not None else [],
        days=values([h / D(estimate.capacity) for h in hours]) if estimate.capacity else [],
        currency=estimate.currency,
    )


def simulate(graph: dict, plan: Simulation):
    """An addition is attached to an explicit anchor selected by the user."""
    nodes = [*graph["nodes"]]
    edges = [*graph["edges"]]
    levels, paths = traverse(nodes, edges, plan.target, plan.include_suggested)
    new = []
    old = []
    if plan.change == "add":
        levels = {n: level + 1 for n, level in levels.items()}
        levels["proposal"] = 0
        paths[plan.target] = "attachment"
        new = [plan.target]
    if plan.change == "remove":
        old = [
            e["id"]
            for e in edges
            if plan.target in (e["source"], e["target"])
            and (
                e["status"] == "confirmed" or plan.include_suggested and e["status"] == "suggested"
            )
        ]
    report = ImpactReport(
        levels=levels,
        paths=paths,
        deliverables=[
            n["id"]
            for n in nodes
            if (n["kind"] == "deliverable" or n.get("deliverable")) and n["id"] in levels
        ],
        new_links=new,
        obsolete_links=old,
        **effort(plan.estimate, set(levels) - {"proposal"}),
    )
    return {"nodes": nodes, "edges": edges, "report": report.model_dump()}
