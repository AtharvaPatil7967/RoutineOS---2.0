# Local operations

Launch from a clean extracted candidate using [README](../../README.md). The launcher prepares the database, applies verified local extensions, starts the authenticated worker, verifies readiness and then binds Next to loopback. The local development profile generates secrets. [Example variables](../../deploy/local.env.example) document the production-mode synthetic profile only. No provider, device or calendar credential is required.

|Probe|Expected|Response to failure|
|---|---|---|
|GET /api/health|200 live|Check the process, port and startup errors.|
|GET /api/health?probe=ready|200 when selected release columns are readable|On 503 inspect database reachability, the 3.9 HistoryImport upgrade and runtime read permissions. Verify ordinary operation with an authenticated read. Readiness cannot certify RLS or hosted permissions.|
|GET /api/health?probe=compute|200 ready|503 means disable dependent workflows, check loopback address, token pair and worker status. Ordinary logging can continue with DB access.|

Return only coarse statuses. Restrict detailed probes at future ingress. A fresh x-request-id is assigned in the proxy and forwarded to the request and response. Probe failures and unhandled Next request errors emit bounded JSON events. Use timestamp, event and ID to correlate. Do not attach raw errors, URLs, SQL arguments, session cookies, provider payloads, transcripts, journal content or downloads. The hooks do not replace process supervision. Track probe failures, response times, CPU seconds, memory peaks, disk and last verified restore. No unattended backup or alert schedule was enabled.

## Recovery and secrets

* Check the app, DB and worker separately. During timeout or worker failure keep manual controls available. Never treat an empty fallback as evidence. Authentication can fail closed on DB errors.
* Stop the owned launcher with Ctrl+C and wait for both child services and PostgreSQL. Restart the same verified copy. Do not stop unrelated services. The integration suite also replaces Next with a fixture process and verifies listener shutdown.
* For a worker rotation stop new computation, drain in-flight requests, generate a new random 32-byte value outside logs and update both endpoints together. Restart them, recheck compute and confirm old access no longer works. The token also derives opaque identifiers. Rebuild affected projections and recheck source bindings. Rotate JWT and DB credentials independently. A JWT rotation invalidates sessions.
* Check backup completion, protected location, age, size and restoration evidence. Failed integrity checks, a missing copy or missed owner-approved recovery window block changes. See [recovery procedure](DATABASE_MIGRATION_RELEASE_PLAN.md). Never restore over an active database.
* For suspected disclosure restrict access first, preserve sanitized evidence, rotate affected credentials, notify the authorized operator, assess scope and restore into an isolated target if needed. Require review before reopening. No public status or user messages are sent automatically.

Calendar uses file selection only. Offline storage is tab-based and opt-in. Memory collection, planning access and interventions have independent controls. AI_EXTERNAL_ENABLED defaults off. Any future live provider requires a named AI_PROVIDER, model, matching server credential, authorization, per-request consent and account permission. AI_RETENTION_DAYS defaults to 30. The verification flags are listed in [CI](CI_CD_GUIDE.md). Do not set them for personal use.
