# Phase 2 performance verification

## Method

The production build ran on loopback with a disposable PostgreSQL database and Chromium. The [browser driver](../../tests/phase2-ui.mjs) uses wall time from just before the action to a visible selector or a theme attribute, rounded to milliseconds. It waits for rendered content, without attempting to time the last animation frame. The [measurement file](../../scratch/phase2-build/phase2-ui/results.json) and [integration log](../../scratch/phase2-build/test-integration.log) are local evidence. Durations include browser automation overhead. No network throttling or CPU emulation was applied.

| Operation | Phase 2 ms | Phase 1 ms | Endpoint of measurement |
| --- | ---: | ---: | --- |
| Initial public visit in new context | 423 | — | Landing heading and fonts |
| Account registration | 866 | — | Submit to dashboard week panel |
| Create habit | 150 | — | Submit to new check-in control |
| Start Focus | 116 | — | Click to Pause available |
| Populated Command Center | 254 | — | Direct page navigation to week panel and fonts |
| Command Center to goals | 210 | — | Rail click to target editor action |
| Populated calendar | 333 | — | Month grid and first dated row |
| Analytics | 398 | — | Default period and first chart SVG |
| Switch appearance | 109 | — | Click to light theme attribute |
| Warm dashboard JSON, median of 10 | 20.7 | 24.0 | Same integration request loop |
| Warm dashboard JSON, maximum of 10 | 36.2 | 38.6 | Same loop |
| Mobile dashboard | 1297 | 1807 | Existing integration navigation to heading |

Only the last three rows have matching [Phase 1 instrumentation](../../scratch/phase1-build/test-integration.log). Dashes mean no matching measurement. Browser rows are single samples. The mobile baseline uses a different flow and readiness marker from the direct desktop visit. Lower times in this run cannot establish a lasting improvement. For example, an earlier successful Phase 2 run measured 1493 ms for mobile navigation and 19.1 ms for the warm request median.

## Scale and cost review

- The new account starts empty, then has a sparse zero, then 90 synthetic daily records, goals, a habit, plans and focus history. The calendar requests a month plus seven days on either side and loads related data in parallel. Its timing measures a bounded month in this account. Neither a multi-year stress test nor the reported personal history was available.
- Activity review defers habit and focus requests until expanded and reuses the result within its selected range. The focus endpoint currently returns at most 40 recent sessions. The chart memoizes date expansion and leaves gaps for missing observations. The timer uses an active countdown and refreshes from persisted state on visibility changes. No model, new chart library, timer dependency or background prediction job was added.
- The client shell, editors and charts still require JavaScript. Calendar mutation callbacks and change notifications can both trigger a refresh. Deduplicating those requests and measuring long-range chart redraws are candidates for profiling. No request trace or React render count was captured. The same 268,470-byte alpine WebP is reused across surfaces.
- Overlapping cold development and build work put pressure on the local machine. The final production checks ran sequentially. Build durations varied substantially with cache warmth and contention. These observations do not establish a RAM, GPU or battery budget. No hardware qualification or field Web Vitals are claimed.
