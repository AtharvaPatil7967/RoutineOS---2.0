# Performance · local synthetic workloads

These measurements come from a single regression run on the local machine. Times include warm runtime effects and are descriptive. They are not latency promises for a specific CPU.

| Operation | Workload | Observed |
|---|---|---|
| Studio API | 10 authenticated loopback reads and JSON parsing, two objectives | 14.93 ms mean |
| Roadmap retrieval | 5 authenticated reads after adding 200 linked objectives, 202 total | 45.15 ms mean |
| Full progress | 200 objectives, 1,000 attempts, 20 runs | 2.4402 ms mean |
| Exact marking | One answer, 1,000 runs | 0.00109 ms mean |
| Review transition | One Full rating, 1,000 runs | 0.00189 ms mean |
| Priority | 200 candidates, 1,000 runs | 0.01935 ms mean |
| Gap detection | One objective and five attempts, 1,000 runs | 0.00160 ms mean |
| Roadmap interaction | Keyboard open, first map control visible, two frames and browser session setup | 125.6 ms |
| JavaScript heap samples | Node test process / Chromium page | 20.9 / 9.2 MiB |

See [pure benchmark](../../tests/learning.test.ts) and [browser and database benchmark](../../tests/learning-ui.mjs). The rendering case used a small nine-node roadmap with a bounded neighborhood. Heap readings exclude other processes and do not measure peaks or total laptop memory. The API timing includes progress computation. The individual kernel times exclude database I/O. No GPU, training job or additional background service is required. Page or index longer histories before increasing snapshot limits.
