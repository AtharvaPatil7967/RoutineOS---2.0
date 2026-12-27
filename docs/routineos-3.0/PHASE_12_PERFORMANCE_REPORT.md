# Phase 12 · Controlled performance measurements

These local measurements use a production Next.js build, an isolated UTF-8 PostgreSQL cluster and the private Python worker. The application runs on CPU. There was no live inference, paid service or external usage charge.

## Routing and validation

The [unit benchmark](../../tests/copilot.test.ts) loops 1,000 times per function. Mean recovery routing took **17.118 µs** and card validation took **6.942 µs**. Node reported **16.64 MiB** JavaScript heap used after the loops. Validation here measures the structured evidence schema, excluding database and source-service validation.

## Authenticated service samples

The [Copilot harness](../../tests/copilot-ui.mjs) times complete loopback requests including NDJSON parsing. Each row below is one observation. The API account contains an initial day, a correction, a dated weekly goal and 49 additional study observations before the recovery question. The separate browser forecast account uses 61 dates. The earlier modules' larger fixtures remain in the same regression suite.

| Request | Elapsed ms | Tool time ms |
|---|---:|---|
| Empty day replay | 31.85 | 10 |
| Memory access disabled | 12.50 | 2 |
| First study draft | 21.11 | 5 |
| Replay with measured study | 26.32 | 11 |
| Follow-up for today | 19.71 | 7 |
| Recovery workflow | 193.26 | Goal 77, Twin 21, budget 6, forecast 63, recovery 9 |
| Unsaved simulation | 48.34 | 37 |
| Learning evidence and queue | 23.44 | 8 and 5 |
| Retrieve conversation | 7.71 | Included in request |
| Detect a due decision after opt-in | 18.40 | Included in request |

The five-tool measurement includes a pending-proposal lookup without movable work. The UI separately exercises the solver preview with a movable task. Timings include different amounts of work. They cannot establish relative model performance.

The first forecast from a loaded composer through visible values and two animation frames took **183.85 ms** including browser automation and debugger session setup. The Chromium target reported **12.99 MiB** JavaScript heap used. These heap readings do not measure peak memory, the entire browser, PostgreSQL or the Python process.

The synthetic provider's first completed fact-selection turn took **27.67 ms**. This measures local fixture, application and persistence overhead only. External latency and cost remain unmeasured. No percentile, concurrency or target-hardware guarantee follows from these samples.
