# Memory and feedback contract · 9.0

[Prisma models](../../prisma/schema.prisma) and [isolated upgrade](../../prisma/upgrades/3.4-memory-local.sql) use three new tables. MemoryControl is keyed by owner and source classification. Missing settings mean collection off, use off and revision zero. Each explicit update increments its version. A KnowledgeNode with kind Memory is the sole personal-memory record. KnowledgeEdge references nodes through composite foreign keys.

| Field | Interpretation |
|---|---|
| id, userId, source | Stable ID, user foreign key and server-derived synthetic or user-entered classification |
| label, kind, origin, ref | Display statement, Memory, evidence family and scoped source ID or finding key |
| state, version, createdAt, updatedAt | Stored lifecycle, optimistic revision and timestamps. Effective state adds conflict and expiry. |
| uniqueKey | Owner- and classification-scoped duplicate key based on normalized topic, value and context or source identity and digest |
| data.algorithm, category, topic, value | 9.0, semantic family, applicability key and structured value |
| context, expires | All days, weekdays or weekends and last valid UTC day |
| start, end, n, verified, confirmed | Source window, observation count, last recorded evidence verification and optional user confirmation time |
| method, result, limitation, fingerprint, details, refs | Method, outcome status, interpretation limits, input fingerprint, endpoint-specific measurements and bounded source references |
| events | Up to 32 timestamped metadata events. No former statement text. |

Explicit preferences cover study window and block duration. A personal constraint sets reserved minutes. Goal context can be declared or sourced. Observed patterns and associations retain the Twin's category. Experiment findings keep the analysis outcome. Recovery outcomes describe checked work. Personal knowledge is unverified user text. Recommendation feedback is attached to the versioned memory and the existing proposal decisions. Hypotheses and forecasts never become observed facts.

## Feedback

An event has event name, UTC timestamp, memory version at the time and optional integer minutes (0–1,440 for outcome only). Supported signals include correction, disable, followed, not followed and outcome. Planner choices use the associated PlanProposal ID, status and decision time. Only the latest 40 linked proposal rows are inspected. Changes to feedback conservatively advance the memory version. An accepted proposal, self-reported adherence and measured minutes are different signals. None modifies an efficacy score or training policy.
