# Security and privacy audit

## Phase 5 · Local forecasts

[Forecast API](PREDICTIVE_API_CONTRACT.md) binds the session to a pseudonymous owner and source class on loopback. Model operations require an action-specific grant and synthetic input. [Session artifacts](MODEL_REGISTRY_SPECIFICATION.md) never load executable files. Rotation or eviction discards them. Source corrections reconcile on the next request. No production permissions changed. Prior hosted blockers remain.

## Phase 2 update

The launcher opts in to [isolated demo access](../../src/lib/demo.ts). Both login UI and POST /api/auth/demo require development mode, explicit opt-in and matching local database targets. The production-build regression checks for a hidden action and a 404. See the [execution record](PHASE_2_EXECUTION_REPORT.md). Local role denials cannot establish deployed privileges. The critical hosted blocker remains open.

## Highest priority

**Critical hosted release blocker, based on prior evidence.** Five legacy Supabase tables were reported with disabled RLS and effective reads for Supabase client roles. Exposure depends on hosted Data API configuration and exposed schemas. Prior catalog evidence does not establish disclosure or current status. Phase 0 inspected local code and historical reports only. In an authorized staging environment validate restore, explicit revocation, effective privileges, RLS, app-role continuity and rollback. Obtain separate production authorization. [Prior production evidence](../../RELEASE_READINESS.md) · [Hardening SQL](../../prisma/upgrades/protect-existing-tables.sql)

| ID and severity | Affected area and evidence | Potential impact | Remediation and gate |
| --- | --- | --- | --- |
| S2 High | [db singleton](../../src/lib/db.ts#L4), [Prisma schema](../../prisma/schema.prisma), [launcher](../../scripts/dev-isolated.mjs#L58). Access depends on app predicates and the configured role. Prisma push does not apply the grants file. | A missing owner predicate or a privileged app role can defeat isolation. Fresh environments can drift. | Gate Phase 3 write paths and hosted release on owner-bound service tests, separated least-privilege app/migrator roles, explicit hardening and effective-privilege assertion. |
| S3 Medium | [JWT helpers](../../src/lib/auth.ts#L27), [logout](../../src/app/api/auth/logout/route.ts#L4), [registration](../../src/app/api/auth/register/route.ts#L12), [rateLimit](../../src/lib/rateLimit.ts). Thirty-day stateless cookie, cookie removal on logout, six-character minimum, process-local limits. | Credential/session risk and uneven enforcement under multiple processes. | Before hosted expansion add stronger password policy, session expiry/revocation and tested rate-limit strategy. Keep HttpOnly, SameSite, production Secure, explicit algorithm and non-PII token claims. |
| S4 Medium | [assistant](../../src/app/api/assistant/route.ts#L108), [draft](../../src/app/api/draft/route.ts), [provider](../../src/lib/coach/provider.ts#L22). Questions, short context and selected evidence can leave the application with a provider configured. Legacy key storage remains in [schema](../../prisma/schema.prisma#L114). | Sensitive user text or derived behavioral data transfer, indirect instruction conflicts, credential retention in old data. No live-provider test this phase. | Gate Phase 12 provider use on opt-in purpose-specific consent, redaction, tool allowlists, revoke controls, legacy column inventory without reading values, and rubric tests. Remove legacy key support through approved migration. |
| S5 Medium | [backup export](../../src/app/api/backup/export/route.ts#L97), [demo clear](../../src/app/api/backup/clear/route.ts#L5), [conversation expiry](../../src/app/api/assistant/route.ts#L22). Export omits settings, habit/focus and chat domains. No comprehensive user erasure flow. Retention cleanup triggers on history access. | Users cannot fully retrieve or erase all data, and inactive chats can persist past intended retention. | Gate new data domains on export/erasure design and hosted release on purge, backup retention and idempotent derived-data invalidation. Label demo clear accurately. |
| S6 Medium | [Proxy](../../src/proxy.ts#L2), [routine DELETE](../../src/app/api/routines/%5Bid%5D/route.ts#L60), [plan DELETE](../../src/app/api/plans/%5Bid%5D/route.ts#L9). Proxy checks origin when present plus cross-site metadata. Routes resolve ownership before deletion. | Cookie presence is a UX guard, and new mutation handlers can drift from domain-level auth, ownership and revision requirements. | Gate later mutation work on route/owner/CSRF tests, centrally enforced origin policy where appropriate, shared owner predicates and revision-scoped commands. Current synthetic tests cover representative denials. |
| S7 Medium | [demo endpoint](../../src/app/api/auth/demo/route.ts#L6), raw error logging in [auth helper](../../src/lib/auth.ts#L60) and several routes. | Abandoned demo owners accumulate, operational errors can carry metadata depending on exception and log transport. | Gate hosted traffic on demo retention policy and reviewed safe error logging. Add correlation IDs and exclude sensitive text, URLs, tokens and provider bodies. |
| S8 Design gate | No model artifact, consent ledger, experiment or offline queue implementation. [Service worker](../../public/sw.js) caches four public files. | Future artifacts and experiment results can encode personal data. Durable offline state requires owner change, revocation and conflict care. | Gate Phase 3/8/13 features on artifact scope and checksum, private export/erasure, consent revocation, synthetic denial tests, private storage expiry and explicit conflict resolution for any offline queue. |

Local inspection found no confirmed cross-owner data exposure. The migration rehearsal tests a disposable PostgreSQL cluster with simulated roles. Proxy cache directives, Prisma scoping, confirmed draft saves, and same-provider fallback are reusable controls. Credential files are ignored and were excluded from the validation copy. Phase 0 did not audit hosted access, provider processing, runtime logs outside controlled tests, or advisory databases. Use security requirements reviews for each new mutation/tool. [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/)

## Phase 6 local verification

The [simulation adapter](../../src/lib/simulation.ts) checks the local configuration and scopes both source reads and library operations to the current user. It checks the response digest and source, bounds the payload, rechecks the projection and retains only approved inputs and report fields. The [integration suite](../../tests/simulation-ui.mjs) verifies authentication, account separation, immutable sources, invalidation, source deletion, and loss of the private service. The restricted local role was tested directly under another owner’s transaction setting. The database owner used in a preview may bypass row policies, so explicit filters remain necessary. No assurance about production Supabase roles or hosted security follows from these local tests.

## Phase 7 local verification

[Proposal decision tests](../../tests/optimization-ui.mjs) exercise owner and source scoping, RLS, missing confirmation, source changes, stale scenarios, duplicate approval, simultaneous applications, a forced write failure, guarded restoration and source erasure. Owner filters complement the local database policy. The worker only returns proposed schedules. The [application adapter](../../src/lib/optimization.ts) validates every result and controls writes to future or current plan dates. See [evaluation](PHASE_7_EVALUATION_REPORT.md). These local tests establish no hosted access guarantees.

## Phase 8 · Personal Experiment Lab

The prior S8 inventory predates M09. The [local contract](EXPERIMENT_API_CONTRACT.md) now uses the application session, owner and source filters, version checks, explicit start and preview confirmations, transaction-local owner context and restricted SQL policy. The invalidation function uses qualified objects, a fixed search path and no public execute grant. Local verification includes cross-account HTTP and restricted-role negative checks, synthetic labeling and rejection of stale proposals. A privileged local app connection can bypass RLS. These tests do not establish hosted permissions. A deployment would require a separate role, trigger, retention and privacy review.

## Phase 9 · Memory and Knowledge

See [privacy controls](MEMORY_PRIVACY_CONTROLS.md). The /memory route is protected. The API derives owner and synthetic classification, uses scoped queries, strict actions and version checks. Local role tests cover the new tables. Composite endpoint constraints, cycle limits and minimized retrieval protect the graph. No stored text invokes tools. The worker receives existing minimized profile inputs only. Local checks do not establish hosted role, retention or provider behavior.

## Phase 11 · Local journal and temporal reports

The Life API enforces server-selected ownership, source partition, private no-store responses, origin checks and bounded writes. Journal text stays inside its authenticated workspace. Graph labels use opaque references and strategy snapshots exclude original free text. Application-role isolation, unauthorized second-account access, source changes and owner deletion of a decision are covered in [evaluation](PHASE_11_EVALUATION_REPORT.md). Local plan creation captures only numeric targets. Collection and planning controls remain opt-in. Report freshness is checked on open. Stale aggregate payloads are retained until deletion. These checks do not resolve hosted Supabase grants or certify a public release.

## Phase 12 · Copilot

The [threat boundary](AI_SECURITY_AND_PROMPT_INJECTION.md) separates authenticated owner reads, local calculations, proposals and confirmed operations. Browser consent and server configuration both gate optional external model use. Speech recognition may process audio externally only after separate consent. Review the [approval lifecycle](AI_ACTION_APPROVAL_FRAMEWORK.md) and [live gate](LIVE_PROVIDER_ACCEPTANCE.md) before any hosted evaluation.

## Phase 13 · local integration

See the [local audit](PHASE_13_SECURITY_AUDIT.md), [erasure framework](PRIVACY_AND_DELETION_FRAMEWORK.md) and [open Supabase remediation](PRODUCTION_SECURITY_REMEDIATION_PLAN.md). Local denials across 23 tables do not close the hosted finding.
