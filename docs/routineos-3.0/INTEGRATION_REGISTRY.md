# Integration registry · M25

The integration names below describe capabilities. A configured adapter alone never authorizes disclosure. The [live register](LIVE_INTEGRATION_ACCEPTANCE.md) is authoritative for off-device gates.

|ID and status|Capability and setup|Authority and data boundary|Failure handling and test|
|---|---|---|---|
|calendar.file · VERIFIED_LOCALLY|Calendar, UTF-8 iCalendar, migration 3.8|Signed-in owner chooses events and optional descriptions. Downloads leave browser controls.|Reject unsupported files and recheck conflicts. data-controls.test.ts and integrations-ui.mjs|
|offline.tab · VERIFIED_LOCALLY|Open Settings, secure context, session storage, UUID|Explicit tab opt-in. Plain dates, minutes and habit references stay local until sync.|Manual bounded retry and review. integrations-ui.mjs|
|pwa.shell · VERIFIED_LOCALLY|Production build on localhost, service worker|Public assets only. No account cache.|Offline page, cache rotation. integration.mjs|
|reminders · AVAILABLE|Copilot preferences and Settings reminders|Owner opt-in, local device permission separately. Category and cooldown state.|On-demand only, no remote fallback. copilot-ui.mjs|
|personal.export · VERIFIED_LOCALLY|CSV routines or JSON v1|Session owner, sensitive local download|No partial JSON stream. integrations-ui.mjs|
|history.csv · AVAILABLE for fixtures|Python dry_run.py and synthetic UTF-8 CSV|Operator chooses owner and zone. Zero writes.|Row issues, stable hashes. test_pipeline.py|
|postgres · local only|Embedded PostgreSQL plus Prisma, SQL 3.8|App role, account scopes and transaction policies|Fail closed. integration.mjs and restore.mjs|
|compute · local only|Private loopback Python, ephemeral token|Server projections, no browser credentials|Unavailable state and manual workflows. readiness.mjs|
|provider.openai / provider.gemini · BLOCKED|Server-only keys and model, gateway opt-in|Per-request consent and account veto. Question and bounded evidence can leave device.|Local tools or error. provider-fixture.mjs|
|voice.input / voice.output · UNSUPPORTED on some browsers|Browser speech interfaces|User action, recognition may transmit audio to browser vendor|Text alternative. copilot-ui.mjs synthetic callback|
|calendar.google / calendar.outlook / push / email · UNSUPPORTED|No live connectors|No OAuth grants, calendar fetch or messaging|No dispatch or credentials. Out of scope|
|hosted.web / hosted.db / hosted.compute · BLOCKED|Separate hosted environment needed|No release authority or verified permissions|[Remediation](PRODUCTION_SECURITY_REMEDIATION_PLAN.md)|
