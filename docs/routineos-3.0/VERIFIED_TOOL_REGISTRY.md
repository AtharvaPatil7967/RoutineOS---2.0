# Verified tools · Phase 12

The executable [registry](../../src/lib/coach/tools.ts) supplies the schemas, permission, access type, time limit and source requirements. The [contract](../../src/lib/coach/contract.ts) rejects extra fields. All operations require the server session. Owner and classification come from the server. There is no browser tool dispatch endpoint.

Every invocation accepts a validated day, week/month span and metric. Optional scenario number or study minutes apply to simulation only. Drafts use a discriminated operation. Handoffs use an allowlist. Output is one typed card per attempted tool with up to eight finite measures and eight source references. The dispatcher limits each to seven seconds. A failure withholds measurements and emits a sanitized status.

| Tool | Access | Authoritative evidence and boundary |
|---|---|---|
| routine | Read | One recorded day, actual observations only |
| replay | Read | Same Life service, plans and checks retained separately |
| timeline | Read | Grouped event count in the selected period |
| decision | Read | Active decisions, due count and current outcomes, excluding reasoning |
| strategy | Calculate | Weekly or monthly review, revision reference and paired metrics |
| goal | Calculate | Effective study, workout, sleep or distance target with observation coverage |
| behavior | Calculate | Current 30-date Twin metrics with supporting references |
| forecast | Calculate | Existing baseline, dated estimates or abstention. Never issue or train |
| simulation | Calculate | Current saved scenario totals or a bounded one-day addition without saving |
| budget | Calculate | Phase 7 inspection, capacity and movable work |
| recovery | Calculate | Two-day Phase 7 dry run for movable work, otherwise pending disruption drafts and planner navigation |
| experiments | Read | Existing protocol index and selected evaluation status |
| memory | Read | Count and references of eligible review context. Both switches required |
| graph | Read | Bounded goal neighborhood with both switches required |
| learning | Calculate | Current objective rules and demonstrated counts |
| revision | Read | Count of current due reviews |
| draft | Proposal | Validated input, previous version, impact and deadline |
| handoff | Proposal | Prioritize learning candidates within a stated or example time limit. Navigate to the existing scheduling, learning or memory controls. No draft is silently persisted in the target workspace |

Approved mutation operations are absent from this list. See the [approval contract](AI_ACTION_APPROVAL_FRAMEWORK.md).
