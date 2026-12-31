"""Regression coverage for regeneration of an existing 14-answer Phase 2 interview."""

import asyncio
from uuid import uuid4

import pytest

from app.agents.contracts import Finding, Question, Source
from app.agents.decisions import decision_text, sections_for
from app.agents.intake import Clarifier, Interview, Pipeline, locate
from app.agents.questions import equivalent, fold_aliases
from tests.test_analysis import URL, model, start  # noqa: F401

REQUEST = "I need an e-commerce website with online payments, product pages and an admin panel. I need it quickly."
# Original extraction kinds are deliberately inaccurate. Regeneration must repair the projection.
CASES = [
    (
        "timeline",
        "timeline",
        "quickly",
        "Regarding the timeline issue of needing it quickly, what is the exact target launch date or maximum acceptable development duration in weeks that must be met?",
        "Development should be completed within 8 weeks.",
    ),
    (
        "budget",
        "budget",
        "Missing budget",
        "Regarding the missing budget, what is the allocated financial limit for developing and launching this e-commerce website?",
        "The total development budget is ₹80,000.",
    ),
    (
        "timeline",
        "timeline",
        "Specific deadline",
        "Regarding the specific deadline, is there a fixed external date by which the website must be live?",
        "There is no fixed external launch date. The eight-week timeline is preferred.",
    ),
    (
        "integration",
        "integrations",
        "Payment gateways",
        "Regarding payment gateways, which specific providers (e.g., Stripe, PayPal) must be integrated for online payments?",
        "Integrate Razorpay with UPI, debit cards, credit cards and net banking.",
    ),
    (
        "constraint",
        "integrations",
        "Platform technology",
        "Regarding platform technology, do you require a specific e-commerce platform (e.g., Shopify, WooCommerce) or custom tech stack?",
        "Use React.js, Node.js, Express.js and PostgreSQL.",
    ),
    (
        "security",
        "security",
        "Security requirements",
        "Regarding security requirements, what specific compliance standards (e.g., PCI DSS) must the site and admin panel meet?",
        "Use HTTPS, secure authentication, role-based admin access and hosted payment processing.",
    ),
    (
        "acceptance",
        "acceptance criteria",
        "Acceptance criteria",
        "Regarding acceptance criteria, what specific conditions must be met for the admin panel, payments, and product pages to be considered complete?",
        "Customers must successfully browse products, add items to their cart, complete payments and receive order confirmations. Admins must manage products and orders.",
    ),
    (
        "constraint",
        "features",
        "Catalog size",
        "Regarding the product catalog size, how many total products and variations must the system support initially?",
        "Initially support 1,000 products with multiple sizes and colours.",
    ),
    (
        "objective",
        "features",
        "Accounts",
        "Regarding user account management, must customers be able to create accounts and view order history, or will guest checkout be the only option?",
        "Support customer registration, login, order history and guest checkout.",
    ),
    (
        "objective",
        "features",
        "Shipping",
        "Regarding shipping and fulfillment, which specific carriers and rate calculation methods must be supported at checkout?",
        "Integrate Shiprocket with automatic shipping charge calculation and delivery tracking.",
    ),
    (
        "objective",
        "features",
        "Tax",
        "Regarding tax handling, which specific tax calculation services or jurisdiction rules must be applied during checkout?",
        "Support configurable GST rates and tax invoices. Final tax rules will be provided by the client.",
    ),
    (
        "design",
        "design",
        "Branding",
        "Regarding design and branding, do you have existing brand guidelines and assets that must be applied to the product pages?",
        "The client will provide the logo, product images, brand colours and fonts.",
    ),
    (
        "non-functional",
        "design",
        "Mobile responsiveness",
        "Regarding mobile responsiveness, is a fully responsive design across all mobile devices a mandatory requirement for the initial release?",
        "The website must be responsive across mobile phones, tablets and desktops.",
    ),
    (
        "non-functional",
        "features",
        "Performance",
        "Regarding performance expectations, what are the required page load times and maximum concurrent traffic the site must handle?",
        "Target page loading within 3 seconds under agreed testing conditions and support 500 concurrent users.",
    ),
]


async def legacy(self, source):
    phrases = ("I need an e-commerce website", "online payments", "product pages", "an admin panel")
    items = [
        Finding(
            text=value, kind="objective", category="confirmed", evidence=(locate(source, value, 0),)
        )
        for value in phrases
    ]
    questions = []
    for index, (kind, category, label, text, _) in enumerate(CASES):
        questions.append(
            Question(text=text, category=category, priority="high", relates_to=(len(items),))
        )
        items.append(
            Finding(
                text=label,
                kind=kind,
                category="unclear" if index == 0 else "missing",
                evidence=(locate(source, label, 0),) if index == 0 else (),
            )
        )
    return tuple(items), tuple(questions)


def answered_shop(client, monkeypatch):
    monkeypatch.setattr(Pipeline, "review", legacy)
    p = client.post(URL, json={"name": "E-Commerce Website", "original_request": REQUEST}).json()
    path, data = start(client, URL + "/" + p["id"])
    assert len(data["questions"]) == 14, data
    for q, case in zip(data["questions"], CASES, strict=True):
        r = client.patch(
            path + "/questions/" + q["id"],
            json={
                "sequence": data["sequence"],
                "state": "answered",
                "text": case[-1],
                "client_confirmed": True,
            },
        )
        assert r.status_code == 200, r.text
        data = r.json()
    assert data["brief"]["needs_update"] and not data["brief"]["sources"]
    return path, data


@pytest.mark.usefixtures("model")
def test_rebuild_saved_shop(client, monkeypatch):
    path, data = answered_shop(client, monkeypatch)
    earlier = data["brief"]["revisions"][0]
    fresh = client.post(path + "/brief/generate", json={"sequence": data["sequence"]}).json()
    doc = fresh["brief"]
    assert doc["revisions"][1] == earlier
    assert fresh["questions"] == data["questions"]
    sections = doc["revisions"][0]["sections"]
    text = " ".join(sections.values())
    assert all(
        word not in text for word in ("Regarding", "Stripe", "PayPal", "PCI DSS", "Shopify", "? —")
    )
    assert sections["Budget"] == "₹80,000"
    assert (
        "8 weeks" in sections["Timeline"]
        and "No fixed" in sections["Timeline"]
        and "eight-week" not in sections["Timeline"]
    )
    for word in (
        "1,000 products",
        "cart",
        "order confirmations",
        "registration",
        "login",
        "order history",
        "guest checkout",
        "Razorpay",
        "Shiprocket",
        "delivery tracking",
        "tax invoices",
        "admin panel",
        "manage products and orders",
    ):
        assert word.lower() in sections["Functional requirements"].lower(), word
    assert (
        "product images" in sections["Proposed responsibilities"]
        and "logo" in sections["Proposed responsibilities"]
    )
    assert (
        "tax rules" in sections["Pending information"]
        and "performance test" in sections["Pending information"]
    )
    assert (
        "Razorpay" in sections["Dependencies and integrations"]
        and "Shiprocket" in sections["Dependencies and integrations"]
    )
    assert "React.js" in sections["Scope boundaries"]
    assert "React.js" not in sections["Dependencies and integrations"]
    assert "Shiprocket" not in sections["Project objectives"]
    assert "Product pages" in sections["Deliverables"]
    assert doc["sources"]["Budget"][0]["question_id"] == data["questions"][1]["id"]
    assert fresh["questions"][1]["answer"]["text"] == CASES[1][-1]
    assert "Regarding" not in client.get(path + "/brief/export?format=md").text
    edited = client.patch(
        path + "/brief", json={"sequence": fresh["sequence"], "sections": {"Budget": "A user edit"}}
    ).json()
    assert "Budget" not in edited["brief"]["sources"]
    assert "Proposed responsibilities" in edited["brief"]["sources"]


@pytest.mark.parametrize("missing", [True, False])
def test_clarifier_combines_timeline_and_preserves_evidence(missing):
    src = Source(project_id=uuid4(), version=1, original_request=REQUEST)
    findings, questions = asyncio.run(legacy(None, src))

    class Stub:
        async def generate(self, **kwargs):
            return Interview(
                questions=[
                    dict(
                        index=q.relates_to[0],
                        question=q.text,
                        category=q.category,
                        priority="medium" if i == 0 else "high",
                    )
                    for i, q in enumerate(questions)
                    if not (i == 2 and missing)
                ]
            )

    final, asks = fold_aliases(findings, asyncio.run(Clarifier(Stub(), src).ask(findings)))
    timeline = [q for q in asks if q.category == "timeline"]
    assert len(asks) == 13 and len(timeline) == 1
    assert timeline[0].priority == "high" and "firm deadline" in timeline[0].text
    assert final[timeline[0].relates_to[0]].evidence[0].quote == "quickly"
    assert len({q.relates_to[0] for q in asks}) == 13


@pytest.mark.parametrize(
    "a,b,result",
    [
        ("When do we go live?", "What is the launch date?", True),
        ("How much can you spend?", "What is the project budget?", True),
        ("What payment gateway do you use?", "Which payment provider should we integrate?", True),
        ("What is the maintenance budget?", "What is the project budget?", False),
        ("What is the beta deadline?", "When do you launch?", False),
        ("What is the hard deadline?", "What is the preferred launch date?", False),
        ("Is the budget £10,000?", "Is the budget £20,000?", False),
        ("Which payment methods do we need?", "What payment gateway do you use?", False),
        ("Who will provide the brand assets?", "Which brand assets exist?", False),
    ],
)
def test_question_intents(a, b, result):
    assert equivalent(a, b) == result


def test_non_commitments_and_qualifiers():
    assert (
        decision_text("The budget is up to ₹70,000 plus taxes.")
        == "The budget is up to ₹70,000 plus taxes."
    )
    assert sections_for("Do not include a mobile app.", "functional") == {"boundary"}
    assert sections_for("Maybe add refunds.", "functional") == {"pending"}
    assert sections_for("The agency will supply the images.", "design") == {"responsibility"}


def test_follow_ups_distinguish_uncertainty_and_boundaries():
    assert sections_for("Allow users to pay without creating an account.", "functional") == {
        "functional"
    }
    assert sections_for("Yes", "functional") == {"pending"}
    assert sections_for("Provide a bank card form.", "boundary") == {"boundary"}
    assert sections_for("Retain order history for 6 months.", "functional") == {"functional"}
    assert sections_for("The client will send the images later.", "design") == {"responsibility"}


def test_partial_answers_keep_commitments_separate():
    from app.agents.decisions import missing_details

    assert missing_details("The client will provide the final GST rules.")
    assert missing_details("Load in 2 seconds under agreed conditions.")
    assert not missing_details("Sales are subject to the agreed conditions.")
    assert not missing_details("Load under 3 seconds on 4G, p95, measured in Lighthouse.")
    assert not missing_details(
        "No specific standards required.", "What compliance standards apply?"
    )
