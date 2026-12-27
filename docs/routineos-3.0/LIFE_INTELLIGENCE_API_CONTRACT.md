# Life API · 11.0

The authenticated route is `/api/intelligence/life`. Send JSON writes from the same origin. No client-supplied owner or classification fields are accepted. The response is private and no-store. The source classification and UTC date come from the current session. See [schemas](../../src/lib/lifeContract.ts).

| GET view | Parameters and result |
|---|---|
| timeline | Inclusive start and end. Optional direction recent or oldest, group day/week/month, category, search, link and one-based page. Returns up to 12 events, grouped counts across matches, total and link options |
| replay | date returns one day, mode and ordered event list |
| compare | start, end, from and to define two separate inclusive windows. Returns first, second and nullable changes |
| journal | Private decisions, historical revisions, live comparisons, eligible graph nodes and quiz choices |
| review | date and span week or month. Returns report, revision and generated time |
| archive | Omit id to list owner report metadata. With id, obtain a freshness check and report only if current |
| summary | Due decision count and previous-day availability. No prose |

| POST action | Request fields |
|---|---|
| milestone | date, title, description and optional graph link |
| create | draft containing dated context, alternatives, choice, reason, expectation, assumptions, criteria, method, links and any relevant quiz and target |
| edit, revise | id, version and draft. A revision requires a reason |
| decide, cancel, archive, candidate | id and version |
| outcome | id, version, observation, execution and a rating only for manual evaluation |
| save | date, span and revision of the preview |
| delete | id, version and explicit DELETE confirmation. Applies to private entries and snapshots |

Example

```json
{"action":"milestone","date":"2026-02-28","title":"First working prototype","description":"Completed the local demonstration."}
```

Writes are bounded to 32 KiB with a known length and 100 per minute per user. Malformed data returns 400, missing authentication 401, cross-origin writes 403, unavailable owner records 404, duplicate or stale transitions 409, exceeded size limits 413, unsupported content 415, throttling 429 and service failure 503. The server never interprets arbitrary text as instructions. Reload after a version conflict and review changes before retrying.
