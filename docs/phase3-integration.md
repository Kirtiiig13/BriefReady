# Phase 3 workflow

Open a completed analysis from a saved project. In Project Intelligence, run any of the three tools independently. Each receives the same authorised analysis data and uses the same provider configuration.

1. Review the source evidence in Requirements. The live tools are available only after the analysis completes.
2. Select a stage or severity in Time Machine. Record a review or send the suggested question to Interview.
3. Use Dual Perspective to identify a gap. Saving a proposal records an internal preference. The separate client decision form requires an attestation and records a corresponding answer.
4. Inspect and review graph links. Simulate a change before applying anything. Save the scenario or discard it. Applying requires explicit review of the complete request.
5. Update interview answers, regenerate the brief and reassess affected tools. A new source version needs its own core analysis.

The original single-purpose agent interfaces remain for compatibility. The live implementation uses the richer `IntelligenceInput`, risk, gap, dependency and explanation contracts in `app/schemas/intelligence.py` with the existing `StructuredProvider`. The two roles and reconciliation share one inference. Status and decisions are controlled on the server.

Read [architecture](innovation-architecture.md), [API](api-documentation.md), [storage](database-schema.md) and [manual verification](manual-verification.md).
