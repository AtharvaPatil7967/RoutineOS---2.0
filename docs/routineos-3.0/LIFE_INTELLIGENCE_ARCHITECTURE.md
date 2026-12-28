# Life Intelligence · 11.0

The calendar hosts Timeline and Routine Replay. Reports retains weekly and monthly analytics and adds an on-demand strategy review. Journal is an authenticated workspace. The Command Center requests only optional action availability. Phase 11 contains no autonomous action executor, voice integration or live AI call.

## Request path

1. The [Life route](../../src/app/api/intelligence/life/route.ts) authenticates the session. The existing proxy checks write origins. The handler validates strict request schemas and returns private, non-cacheable results.
2. [Life service](../../src/lib/life.ts) derives user and classification using the existing local intelligence boundary. It sets the PostgreSQL owner scope. Snapshot reads use repeatable read and changes use serializable transactions and the same owner advisory lock as Memory.
3. [Event aggregation](../../src/lib/lifeEvents.ts) reads canonical tables, the Learning ledger, graph endpoints, existing proposal receipts and eligible feedback. Date/range math and evaluations live in the [contract](../../src/lib/lifeContract.ts).
4. [Journal](../../src/lib/lifeJournal.ts) keeps free text inside the journal. [Strategy reviews](../../src/lib/lifeReview.ts) use deterministic metrics. For live context, existing private worker operations provide a current 30-day Twin and accessible forecast history. If one is unavailable the report abstains for that component. The worker does not receive decision or milestone text.
5. The [3.6 local migration](../../prisma/upgrades/3.6-life-local.sql) adds one table. The user relation cascades. A separate canonical partition holds numeric plan creation targets keyed to the plan with cascading deletion. The application never accepts a caller-selected source. Initial target capture has a fixed search path and table names. Client roles receive no direct table access.

## Boundaries

Journal, milestone and review records are scoped to one user and source. Existing routine and plan records are canonical per account. Reading the graph does not turn on memory collection or planning use. Learning and experiment records keep their original classification. Review actions are navigation links. Only existing explicit approval services can change a plan. No hosted upgrade, deployment, external workbook or provider was used.

## Checkpoint 11A

Implemented the temporal contract and projection, replay, comparison, original numeric plan capture, migration runner and rollback checks. Changed prisma/schema.prisma, prisma/upgrades/3.6-life-local.sql, scripts/dev-isolated.mjs, lifeContract, lifeEvents, life service, shared Timeline and Calendar. The local preflight started PostgreSQL and the loopback Python service. Synthetic tests verified leap days, deduplication, missing values, initial and latest targets and paging. An ordering test exposed locale-dependent placement of missing instants. The explicit missing-time comparison fixed it. Legacy plans without a snapshot cannot yield their original targets. The next checkpoint was 11B, the private journal.
