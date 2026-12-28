# Local API v1

## Phase 4 extension

[Digital Twin](DIGITAL_TWIN_API_CONTRACT.md) adds GET and POST /api/intelligence/twin with a bounded days selector and POST /internal/v1/behavioral/profile on the same private transport. The readiness endpoints and snapshot lifecycle remain available independently.

## Browser → Next.js

GET /api/intelligence/readiness checks service availability and returns the signed-in owner's validated latest summary when available. POST to the same URL recomputes on demand. Neither operation accepts query parameters, an identity, an evidence key or a request body. Requests use the usual HttpOnly session and same-origin proxy. The owner limit is 30 requests per process per minute. Responses are private and no-store.

The response contains online and report (null until available). A report includes source, asOf, start, end, version, quality, first, last, categories, observed days, missing days, coverage, freshness, available and total field counts, accepted rows, ten task summaries and sanitized remediation text. The service's evidence list and raw validation data remain server-side. POST supplies a compute duration in Server-Timing. A failed GET probe returns offline with no report. POST returns 503 on service or persistence failure. Additional statuses include 400 for input, 401 for a missing session, 403 for a disallowed origin, 413 for capacity and 429 for rate limiting. Invalid source records produce an invalid report without writing a new snapshot.

## Next.js → private process

All operations require a loopback host and the ephemeral server credential. Requests carrying a browser Origin or Fetch Metadata site are refused. No browser CORS, documentation endpoint, proxy route, database client or public token is provided. The client accepts an explicit numeric 127.0.0.1 HTTP origin only, rejects redirects and applies a four-second timeout per fetch. The worker accepts JSON with a bounded Content-Length, streams at most 2 MB with a four-second read limit, caps row counts and date span, and limits concurrent connections.

| Verb and path | Request | Response |
| --- | --- | --- |
| GET /internal/v1/health | No arguments | schemaVersion 1, featureVersion 1.0, status ready |
| GET /internal/v1/readiness | No arguments | Same process/configuration check |
| GET /internal/v1/version | No arguments | Same contract metadata |
| POST /internal/v1/data/validate | [Batch](BEHAVIORAL_DATA_CONTRACT.md) | Envelope, digest, accepted count, status, structured issues |
| POST /internal/v1/data/quality | Batch | Validation output plus quality and evidence |
| POST /internal/v1/features/build | Batch | Quality output plus [feature vector](FEATURE_REGISTRY.md) |

The common response identifies owner pseudonym, source, asOf, zone, start, end, computationId and schema/feature versions as strings. Status is ok or invalid. Issues have index, sourceId, severity, category, reason and remediation. Quality includes categories, accepted count, featureCount, first/last day, label support and ten task objects with task, status, support and need. Evidence contains kind, sources, observed count, computedAt, missing, freshness and quality. The [client schema](../../src/lib/intelligence.ts) validates nested result types before storage.

Protocol errors use a sanitized error code and schema version. Authentication failures return 403. Invalid envelopes use 422, unsupported media 415, missing or excessive size 413, slow reads 408, unknown query options 400 and unexpected computation failure 500. The worker never returns submitted values in diagnostics. A request with malformed individual records instead yields row-level issues. No public endpoint accepts arbitrary feature payloads.
