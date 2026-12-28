# Simulation API · 6.0

## Browser to Next.js

[GET and POST /api/intelligence/simulation](../../src/app/api/intelligence/simulation/route.ts) require a signed-in app session and the existing isolated local configuration. Private responses use no-store. The in-process limit is 40 requests per owner per minute. No query parameters or owner overrides are accepted. POST needs JSON, a positive Content-Length of at most 32,768 bytes and no transfer-encoding.

| Request | Result |
| --- | --- |
| GET | items, newest creation first, up to 20 per owner and source class |
| POST run | action, version 6.0 as a string and proposals array of one to three. Returns report and null saved ID. |
| POST save | Same fields with exactly one proposal. Omit id to create or include a saved id to update. Returns recomputed report and saved ID. |
| POST delete | action and id only. Returns remaining items. |

The [wire schema](../../src/lib/scenarioContract.ts) specifies the complete [input fields](SCENARIO_DATA_CONTRACT.md). An executable [request example](../../tests/simulation-ui.mjs) covers the full lifecycle. Failed input validation or missing weekly linkage gives 400, missing authentication 401, unavailable saved ID 404, concurrent changes or full library 409, payload or source limits 413, throttling 429 and unavailable or invalid computation 503. A valid but infeasible proposal gets a ledger explaining conflicts. A missing rate or range can leave estimates or sampling null. GET and delete do not call Python.

## Next.js to private FastAPI

One POST /internal/v1/simulation/compare validates, budgets and runs each experiment against the same batch. The worker accepts an authenticated loopback bearer, no browser origin or fetch-site marker, no query string and JSON under the 2,000,000-byte limit. The body contains version, canonical batch, reduced selected plans and nameless proposals. Invalid contracts give 422. Private errors omit input data. The service uses one worker with concurrency limited to eight and a four-second request-body deadline. Next.js uses a four-second fetch timeout, rejects redirects and checks response size up to 4,000,000 bytes.

Return owner digest, source, cutoff, feature and simulation versions, baseline, matched pair count, historical rate and maximum, goal and ordered results. Each result has key, base, uncertainty, sensitivity, disruption and comparable. The app checks the report before removing the digest. The app never supplies service credentials or direct worker paths to the browser. For persistence see [architecture](SIMULATION_ARCHITECTURE.md).
