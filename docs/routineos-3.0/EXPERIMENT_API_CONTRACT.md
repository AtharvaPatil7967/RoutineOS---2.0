# API contract · Experiment Lab

## Application

Authenticated GET and POST at `/api/intelligence/experiments`. Private, uncached JSON. Use a same-origin signed-in session. No user ID, source classification, seed override, report or arbitrary schedule mutation is accepted.

GET returns index, source, today and item. The default item prioritizes today's assigned active experiment. Use `?view=index` for the summary without readings, or `?id=…` for one scoped experiment. The selected detail includes version, revision, protocol, consent, seed, rows, interruptions and result when current.

POST uses a strict discriminated action. All operations except create require id and the current integer version. Successful writes return id, or null on deletion. Read the fresh detail before another write.

| Action | Additional fields and effects |
|---|---|
| create, edit | protocol from [labContract.ts](../../src/lib/labContract.ts). Editing archives the prior draft. |
| review | Validate daily capacity and overlap, generate preview, save sequence |
| activate | confirm = START. Revalidate and lock consent. |
| record | day, replace boolean and entry with followed, missed, deviation, note, amount, total. Use null for absent measures. |
| removeEntry | day. Removes the user entry and any report, preserving source logs. |
| pause, resume, cancel | Stop or resume without reassigning dates |
| complete, evaluate | Close after the final UTC date, then compute a final result |
| propose | confirm = PREVIEW. Returns pending proposal ID and date on a feasible supported result. Planner confirmation remains separate. |
| delete | Remove the scoped experiment |

The route requires JSON with a declared size of 1–16,384 bytes. Normal actions are limited to 100 per minute per owner. Pause, cancel and delete bypass this limiter. Errors include 400 malformed input, 401 sign-in required, 404 inaccessible ID, 409 conflict or stale evidence, 413 size or source bound, 415 content type, 429 throttling and 503 private service unavailable. Failure never implies permission to change a plan.

## Internal worker

POST `/internal/v1/experiments/assign` validates the 8.0 envelope (pseudonymous owner, source, revision, start, pairs, gap, method, manual sequence, minimum, threshold, primary, secondary and seed). Returns the identifying receipt and ordered assignments. POST `/internal/v1/experiments/evaluate` accepts design, closed date, state, interruption and late flags plus ordered rows of day, assigned, followed, value, secondary and deviation. Comparison and interpretation are deterministic parts of evaluation. Replaying the design guards against changed assignments.

Loopback only, existing bearer authentication, browser-origin rejection, strict Pydantic contracts, 2,000,000-byte shared incoming ceiling, 4-second Next.js fetch timeout and 4,000,000-byte response ceiling. Worker outputs are parsed again in Next.js with checks on echo, sample counts, means, differences and proposal gates. Python receives neither credentials for the database nor participant titles or notes.
