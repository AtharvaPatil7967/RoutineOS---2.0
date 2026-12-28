# Local performance · Phase 9

[Reproducible integration workload](../../tests/memory-ui.mjs) using a loopback production build, isolated PostgreSQL and the local CPU worker. Times are individual wall-clock samples measured with performance.now, including authenticated HTTP and JSON parsing. They are not percentiles, service targets or expected remote response times.

## Memory operations

| Operation | Measured ms |
|---|---:|
| Propose supported experiment finding from a 16-date trial | 14.94 |
| Propose 90-day Twin pattern from 80 dated observations | 56 |
| Confirm the opposing setting and re-read the conflict library | 18.17 |

The conflict timing includes the confirmation write and subsequent library GET. Both recompute effective statuses. It does not isolate just the comparison loop.

## Graph and context

| Added nodes | Traversal ms | Context ms | Library and evidence ms | Open graph ms | Used JS heap MiB |
|---:|---:|---:|---:|---:|---:|
| 50 | 19.06 | 16.62 | 8.86 | 207.23 | 8.93 |
| 100 | 13.47 | 14.63 | 8.61 | 142.64 | 14.36 |
| 500 | 28.49 | 25.9 | 13.62 | 157.47 | 19.34 |
| 1000 | 17.72 | 17 | 8.12 | 153.37 | 19.2 |

Each added component has n nodes and n−1 binary tree links. The account's separate functional fixtures remained in place. The test removes each component before inserting the next. Traversal and context requests start at the component root, depth four, default 24-node result cap. The suite asserts that only 24 nodes are returned and truncation is reported. The library GET fetches stored evidence and decision metadata. Graph loading measures a click on Knowledge graph until the 24th button becomes visible plus two animation frames. It includes fetching a recent graph page and source choices, React rendering and browser automation overhead. It does not draw all 1,000 nodes at once.

Heap values are Chromium Runtime.getHeapUsage usedSize snapshots in MiB after the view opened. Browser garbage collection can reduce later readings. The figures exclude browser native storage, server and database processes, worker baseline and system RAM. There is no full-process or sustained-load claim. The implementation caps each neighborhood, limits cycle checks, stores at most 100 memory entries per owner and classification, and uses no GPU-specific processing.
