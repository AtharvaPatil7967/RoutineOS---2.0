# Digital Twin API · v1

## Browser

GET /api/intelligence/twin?days=30 returns the latest computed report. A bodyless POST refreshes the same projection. Both are authenticated, on demand and private. No public input controls the owner, classification, cutoff or record IDs. Specify only one days parameter from 30 (default), 90, 365 or 1100. All windows include today UTC. Recent change comparisons exclude today. GET and POST return the same shape. No write occurs.

The 200 JSON object has one report with the [readiness summary fields](INTELLIGENCE_API_CONTRACT.md), computedAt, revision and [twin](BEHAVIORAL_PROFILE_SCHEMA.md). Inspect twin.metrics, weekdays, trend, findings and sources together. Resolve each integer in refs against that response's sources only. Each reference gives the accepted date and record kind. No raw ID or free text is exposed. Invalid data returns the sanitized issues with null twin. The server timing measures collection, private request, validation and reread within the handler. It excludes transport and initial session verification.

| Status | Meaning |
| --- | --- |
| 400 | Extra or duplicate query, unsupported range, or submitted content |
| 401 / 403 | Session missing or shared origin policy rejected the request |
| 413 | Local projection exceeds 6,000 rows or 2,000,000 request bytes |
| 429 | Per-process limit of 30 Twin requests per owner in one minute |
| 503 | Local service disabled, unavailable, invalid response, timeout or changed projection. Retry from the workspace. |

## Private worker

POST /internal/v1/behavioral/profile takes a Phase 3 [batch](BEHAVIORAL_DATA_CONTRACT.md) and returns the full features/build envelope plus twin. A single operation keeps all four outputs on one cutoff and digest. The [shared transport](INTELLIGENCE_API_CONTRACT.md) supplies bearer authentication, bounded JSON, loopback guards and sanitized errors. The Next client disables redirects, times out after four seconds and requires a declared response length from 1 to 4,000,000 bytes.

[Schema checks](../../src/lib/twinContract.ts) cover versions, units, states, rates, group counts, correlation limits, support categories, comparison arithmetic, unique IDs, eleven findings and reference bounds. The [server](../../src/lib/intelligence.ts) binds the response to the authenticated projection, validates date and type for each evidence source, checks quality and compares the fresh projection before disclosure. This is structural and consistency validation. The trusted local worker still owns the statistical computation and templates.

Use [the integration exercise](../../tests/twin-ui.mjs) with disposable PostgreSQL and the private worker. No provider account or cloud database is involved.
