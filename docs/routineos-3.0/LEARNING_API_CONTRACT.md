# Authenticated Learning API · 10.0

Use the current session and same-origin protections. The route is `/api/intelligence/learning`. Successful reads and writes return JSON with private no-store caching. Strict schemas reject client ownership fields, duplicate query parameters, unknown properties and non-JSON writes. Maximum body size is 32 KiB with known content length. The write limit is 100 per minute per user.

| GET view | Response |
|---|---|
| studio (default) | Contract, source, UTC day, active graph, rules, activities, observations, redacted quizzes, attempts, reviews, rows, groups, summary, trends, candidates, sessions and eligible preferences |
| quizzes | Current versions with objective questions, ID and label |
| summary | Due count and next objective/date |

Studio reads at most 2,000 active learning-related nodes, 5,000 edges and 3,000 records. Over-limit snapshots fail closed. The memory endpoint serves existing graph actions node, link, connect, unlink and rename. Use the [executable schemas](../../src/lib/learningContract.ts) for exact field and range checks.

| POST action | Required data and behavior |
|---|---|
| starter | goal, skill, first and second labels create a connected draft structure on explicit submission |
| objective | parent, title and rules with criterion test, practical or milestone |
| activity | nodeId and item with date, minutes, category, completed, evidence and note. Optional task and source ref |
| quiz | nodeId, title and questions. Optional previous quiz row ID replaces a version |
| attempt | quiz version row ID, unique UUID token, answers and ratings arrays in question order. Returns id, mark and corrections |
| void | id and version of erroneous activity or attempt |
| review | nodeId, prompt, estimated minutes and intervals, optional first due |
| rate | id, version, outcome, optional intervals and due. Reschedule requires due |
| propose | day, minute budget, optional memory ID. Returns pending proposal ID, date and selected items |

Example request for a new review

```json
{"action":"review","nodeId":"objectiveID","prompt":"Trace the path without notes","minutes":5,"intervals":[1,3,7,14,30]}
```

Expect 400 for invalid fields, 401 for unauthenticated access, 404 for unavailable scoped sources, 409 for duplicates, stale versions or conflicts, 413 for size limits, 415 for unsupported content, 429 for throttling and 503 for unavailable dependencies. Refetch before retrying a correction. Keep the same submission token across retries.
