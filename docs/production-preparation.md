# Hosted release checklist

Start with [deployment](deployment-guide.md). The [environment table](environment-variables.md) and [security review](security-review.md) describe the release configuration. Preserve the Phase 5 ZIP and the known working local database. Run [production testing](production-testing.md), including the session-isolation check, before presenting a URL. For recovery see [rollback](backup-and-rollback.md).

Before a longer public rollout, use a durable task executor and shared rate limits, introduce verified access and recovery, schedule encrypted backups, define retention, load-test long histories, review operating cost and test assistive technology and physical devices. This release targets the single-instance hackathon workflow.
