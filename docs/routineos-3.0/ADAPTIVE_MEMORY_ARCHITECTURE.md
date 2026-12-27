# M10 · Adaptive memory architecture

Memory is opt-in and local. The [workspace](../../src/app/memory/page.tsx) separates collection, review and permission to offer approved context. Saving evidence has no effect on the current plan. The Command Center receives only review counts. The planner and simulator display opt-in choices when the account has enabled context.

## Request path

1. [Next.js handler](../../src/app/api/intelligence/memory/route.ts) authenticates the session, derives the owner and source with the existing intelligence connector and validates a closed set of commands. Responses are private and uncached. The 8 KiB POST limit, per-account throttle and existing same-origin proxy apply. Deletion, disabling and control changes remain available when the ordinary mutation budget is exhausted.
2. [Memory service](../../src/lib/memory.ts) checks the controls, source, row version and state. Serializable mutations take a per-owner advisory lock. Snapshot reads use repeatable read. Database triggers retire dependent records and delete canonical links with their parent.
3. [Knowledge repository](../../src/lib/knowledge.ts) scopes reads and both endpoints by owner and classification, determines effective states and limits traversal. The context selector uses these states, day type, date, workspace and graph proximity.
4. Phase 7 remains the author of pending proposals. A memory binding is created internally after the user requests a preview. Its control and memory versions are rechecked on generation, freshness check and approval.

## Compute and API

The existing private POST /internal/v1/behavioral/profile supplies the 90-day Twin computation. The user must explicitly request it. The worker receives the existing minimized numeric batch, never memory notes or graph labels. The adapter checks the returned owner, source, period, evidence and a second normalized input fingerprint. PostgreSQL transactions and deterministic TypeScript rules handle conflicts and graph traversal. No additional inference service, public worker, graph database, dependency, AI provider or training task is needed. A worker outage affects Twin proposals and optimizer generation. Local graph operations, explicit memories and deletion do not call the worker.

Use GET /api/intelligence/memory with view list (default), summary, sources, graph or context. Query parameters include id, kind, q, limit, depth, mode, day and workspace. POST uses [strict command schemas](../../src/lib/memoryContract.ts). Memory commands include controls, write, edit, scope, candidate, twin, confirm, activate, reject, disable, reopen, supersede, feedback, preview and delete. Graph commands include node, link, rename, validate, connect, unlink and delete. Stale versions or duplicates return 409. Malformed input returns 400, missing session 401, scoped misses 404 and private service failure 503.

See [data](MEMORY_DATA_CONTRACT.md), [lifecycle](MEMORY_LIFECYCLE.md), [evidence](MEMORY_EVIDENCE_FRAMEWORK.md) and [privacy](MEMORY_PRIVACY_CONTROLS.md).
