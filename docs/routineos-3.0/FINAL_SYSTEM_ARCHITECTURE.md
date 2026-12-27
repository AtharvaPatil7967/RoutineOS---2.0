# Final system architecture · RC1

```text
Browser / installed shell
    │ same-origin session, owner-scoped calls
    ▼
Next.js App Router + Prisma ──────► PostgreSQL 18.6 / 23 models
    │ validated, pseudonymous projections        ▲
    ▼                                           │
Loopback FastAPI ── bounded results ──► Next validators and approval transactions
```

Next.js owns sessions, API validation, authorization and every persistent write. Prisma and reviewed SQL enforce foreign keys, scoped relations, triggers and selected transaction-local owner policies. Some local connections own tables. Application predicates remain essential. The private worker has no database credentials. Routes compute statistics, baselines, sensitivity, allocations and experiment summaries. No GPU, job broker or public compute endpoint is required.

|Stage|Boundary|
|---|---|
|Observe|Routine and plan dates, goals, habits, focus and learning evidence retain owner and provenance.|
|Understand|Validate and normalize, compute features and coverage, distinguish zero from missing.|
|Predict|Use a statistical baseline or abstain. Retain cutoff and support metadata.|
|Simulate|Use proposed inputs and observed summaries. Preserve the source revision.|
|Plan|Respect rest, commitments, deadlines and time budgets. Recheck before approval.|
|Execute|An explicit approval creates the authorized mutation. Plans and observations remain distinct.|
|Evaluate|Compare observations, attempts, review results, experimental assignments and outcomes.|
|Adapt|Permissioned evidence can become a candidate. Confirmation and planning use are independent gates.|

The [private client](../../src/lib/intelligence.ts) accepts matching loopback database scope and a server-held 64-hex token. Verifying a response includes bounded content length and domain schema validation. The [worker](../../intelligence-service/main.py) checks bearer, Host and browser headers, denies query strings and rejects bodies over 2,000,000 bytes. Model actions also require an action grant. Fetch rejects redirects and has a 4 s deadline with a 4,000,000-byte declared response limit. CPU-bound work still needs host-level supervision. See [operations](OPERATIONS_RUNBOOK.md).

Copilot renders typed tool results. Providers are optional and cannot approve a write. Memory and reminders default off. A public-assets-only service worker provides an offline page. Drafts are plaintext, manually enabled in Settings and limited to the open tab. Automatic external calendar retrieval and delivery are absent.
