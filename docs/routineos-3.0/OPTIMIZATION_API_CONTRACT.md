# Optimization API contract

[Next.js route](../../src/app/api/intelligence/optimization/route.ts) at /api/intelligence/optimization accepts a signed-in session. GET returns saved items with current outcomes for applied plans. POST accepts JSON only, no query parameters, an explicit body length up to 65,536 bytes and no transfer encoding. Requests use the existing origin guard, private no-store responses and a per-user in-process limit of 70 per minute.

| POST action | Accepted fields besides action | Behavior |
| --- | --- | --- |
| inspect | range containing start, length and nullable scenario | Read current context and editable settings |
| generate | version string 7.0 and settings | Generate, validate and save feasible alternatives. Returns id and payload. ID is null without a valid proposal. |
| check | id | Check owner, pending status, source revision and remaining feasibility |
| reject | id | Reject all alternatives without a plan change |
| approve | id, strategy, confirm equal to APPLY | Atomically apply the selected stored alternative after revalidation |
| restore | id, confirm equal to RESTORE | Restore previous plan values only while the revision matches |

No operation accepts an account, provider, arbitrary solver output or full replacement plan from the caller. GET, inspect and check perform no plan writes. Projection comparisons and proposal persistence are combined in generate. Common failures use 400 for invalid fields, 401 for missing authentication, 404 for inaccessible IDs, 409 for stale or competing changes, 413 or 415 for transport limits, 429 for throttling and 503 for unavailable computation, invalid results or storage failures. The manual plan routes remain separate.

## Private computation

POST /internal/v1/optimization/generate reuses authenticated loopback middleware, a 2,000,000-byte cap, four-second body deadline and no browser origins. The app sets a four-second fetch timeout. A single worker with an eight-connection concurrency cap processes bounded tasks sequentially. The worker accepts already adjusted constraints and event metadata. It returns the version, owner digest, source, revision, statuses, issues and candidates. The app checks the envelope and independently audits each candidate before saving. This service has no write endpoint. Private contract failures return 422. The API supports no remote solver or AI tool.

See [typed operations](../../src/lib/optimizationContract.ts), [private implementation](../../intelligence-service/app/optimization.py), [executable examples](../../tests/optimization-ui.mjs) and [lifecycle](PLAN_PROPOSAL_LIFECYCLE.md).
