# System architecture

## Phase 5 · Local forecasts

The [Intelligence Hub](PREDICTIVE_API_CONTRACT.md) uses the existing local Python worker. Daily and weekly forecasts, rule explanations and session history operate without a provider. Only an explicit synthetic action trains a ridge candidate. There is no new database object.

## Phase 4 · Digital Twin

Command Center links to the authenticated /digital-twin workspace. Next.js sends a bounded owner projection through the existing local Python service and checks it again before returning a transient report. See [Digital Twin architecture](DIGITAL_TWIN_ARCHITECTURE.md). No schema changes or new credentials.

## Phase 3 local implementation

The optional [private computation service](INTELLIGENCE_SERVICE_ARCHITECTURE.md) receives minimal, authenticated local batches. Next.js handles owner scoping, result validation, storage and the [readiness endpoint](INTELLIGENCE_API_CONTRACT.md). The [pipeline](DATA_PIPELINE.md) is synchronous, bounded and requested explicitly. Tracking continues without the worker. Later proposals for queues and models remain future work.

## Phase 2 local implementation

The [migration](SCREEN_MIGRATION_MATRIX.md) keeps 25 handlers and the storage schema. [Day helpers](../../src/lib/dayView.ts) handle dates and optional checkmarks in `DailyPlan.customFields.routineOsChecked`. Plan revisions still govern saves. Checks never count as logged time. [Feature parity](FEATURE_PARITY_REPORT.md) covers legacy rows, time semantics and timer recovery.

## Observed in RoutineOS 2.0

The App Router uses a shared browser shell and same-origin JSON/NDJSON endpoints. Route Handlers authenticate a cookie, enforce owner predicates, and use a Prisma singleton. Pure TypeScript utilities already handle civil dates, normalized durations, scores, descriptive evidence, goal revisions and verified coach facts. One gateway adapts OpenAI and Gemini. Background ML, independent computation APIs, and a job service are absent. The [repository audit](PHASE_0_REPOSITORY_AUDIT.md) links implementation locations.

## Proposed modular monolith with a private computation service

```mermaid
flowchart LR
  UI["Next.js workspaces"] --> API["Authenticated Next.js API"]
  API --> Domains["Domain services and owner checks"]
  Domains --> PG["PostgreSQL via Prisma"]
  Domains --> Features["Point-in-time feature pipeline"]
  Features --> PG
  Domains --> Jobs["PostgreSQL jobs and results"]
  Jobs --> Worker["Application-owned worker"]
  Worker --> CPU["Private Python / FastAPI compute"]
  Domains --> CPU
  API --> Tools["Verified tool registry"]
  Tools --> Domains
  Tools --> Provider["Optional explanation provider"]
  CPU --> Artifacts["Versioned model artifacts"]
```

Next.js owns public routes, sessions, authorization, consent, input validation, business constraints, confirmed writes and Postgres. Shared domains own routine normalization, feature/evidence construction, plan feasibility, experiment outcomes and export/delete policies. Route Handlers delegate to services as domains evolve. Python consumes versioned numerical feature slices and opaque job IDs, with no browser access, long-lived database credentials or provider keys. Keep handlers deterministic for a declared model version and seed. A stateless compute process is removable in local keyless mode.

| Boundary | Decision and failure behavior |
| --- | --- |
| Application → compute | Bind to loopback locally. For a future private deployment use network allowlist and authenticated service identity with short-lived audience-bound credentials. Validate version, size, request ID, deadline, task type and artifact version. Replay-safe job IDs. Cap in-flight requests. |
| Synchronous calls | Quick cached inference and short deterministic operations. Explicit bounded deadline and data freshness. On failure show a labeled rule-based result or an unavailable state. Existing logging and planning still work. |
| Long computations | PostgreSQL job table with owner, type, idempotency fingerprint, priority, attempt, lease/heartbeat, run deadline, cancellation and state. An app-owned worker claims via transactional locking, sends validated input to compute and persists sanitized output. Use backoff, retry idempotent work only, recover expired leases, surface failures and provide cancel. |
| Caching | Start with computed summaries and owner-scoped Postgres result rows keyed by feature/model version, as-of, settings, source revision and horizon. Invalidate on data, consent and model changes. No shared browser/private cache. |
| Model artifacts | Store immutable manifest, checksum and evaluation alongside approved artifact metadata. Local owner-isolated files outside the web root, restrictive permissions, manifest/schema validation and an allowlisted serializer. Fall back by changing an atomic active-version pointer. No arbitrary pickle uploads. |
| Monitoring | Correlate redacted request/job IDs, feature/model versions, elapsed time, failures, queue lag and coverage. No free text, raw slices, credentials, or user-level telemetry by default. |
| Deployment | Local processes first. A future hosted frontend needs an independently deployed private worker/compute endpoint with explicit locality, secret-manager, network, timeout and rollback review. Supabase/Vercel stay deferred. |

A separate Python boundary is justified once reproducible calibration, forecasting or constrained optimization exceeds the existing TypeScript tools. Phase 3 can establish owner/date/event contracts and deterministic baselines in TypeScript first. Choose Python dependencies individually in a measured spike. NumPy or standard Python first, Pandas for inspections where useful, scikit-learn for classical models, SciPy for optional statistics, statsmodels for comparison baselines, OR-Tools only when the deterministic schedule builder fails representative constraints. [CP-SAT reference](https://developers.google.com/optimization/cp/cp_solver)

Existing Tailwind, React, Lucide, Recharts and CSS support the redesign. Prototype accessible graph details as DOM lists first. Evaluate shadcn/ui, Motion and React Flow only if individual needs survive accessibility, bundle and maintenance review. No new infrastructure is required now. See [ML and resource budgets](ML_ARCHITECTURE.md), [AI boundaries](AGENTIC_AI_ARCHITECTURE.md) and [database evolution](DATABASE_EVOLUTION_PLAN.md).

## Phase 6 · Personal simulation

[Simulation Studio](SIMULATION_ARCHITECTURE.md) uses the authenticated /simulation workspace, one Next.js route and one private loopback comparison route. [M12](TIME_BUDGET_ENGINE.md) accounts for fixed, protected, planned and proposed minutes. M07 compares at most three user-defined alternatives. Saved scenarios are local projections with source invalidation. No scenario operation can apply a schedule, train a model, issue a forecast or request an AI provider.

## Phase 7 · Planner decisions

[Optimization and recovery](OPTIMIZATION_ARCHITECTURE.md) reuse My Day, validated [Studio handoffs](ADAPTIVE_RECOVERY_ENGINE.md) and the local private worker. The authenticated app controls source projection, independent verification and [approved plan writes](PLAN_PROPOSAL_LIFECYCLE.md). No assistant or worker route applies a plan. Manual planning works independently.

## Phase 8 · Personal Experiment Lab

[M09](EXPERIMENT_LAB_ARCHITECTURE.md) owns the prospective protocol lifecycle. The authenticated app derives assigned-date observations and persists results. Phase 3 transports minimized requests. Phase 7 verifies capacities and owns any separately approved plan write. See [evidence](EXPERIMENT_EVIDENCE_FRAMEWORK.md).

## Phase 9 · Memory and Knowledge

[Adaptive memory](ADAPTIVE_MEMORY_ARCHITECTURE.md) and the [personal knowledge graph](KNOWLEDGE_GRAPH_ARCHITECTURE.md) share the authenticated Next.js boundary. M11's [goal trace](GOAL_TO_ACTION_GRAPH.md) uses existing goal and task identities. Only explicit context selection can produce an optional pending proposal. No autonomous plan write or learning assessment is enabled.

## Phase 10 · Learning Studio

[Learning intelligence](LEARNING_INTELLIGENCE_ARCHITECTURE.md) extends Goals and Growth, the graph and Phase 7 proposal flow. Next.js handles deterministic learning logic locally. The private worker retains optimization and experiment evaluation. [API](LEARNING_API_CONTRACT.md) · [Retention](LEARNING_RETENTION_FRAMEWORK.md).

## Phase 11 · Life Intelligence

[Life Intelligence](LIFE_INTELLIGENCE_ARCHITECTURE.md) projects canonical records for Timeline, Replay and Reports. The Journal manages private versioned choices. Existing worker endpoints supply supported statistical context. [Service contract](LIFE_INTELLIGENCE_API_CONTRACT.md) · [Saved reports](STRATEGY_REVIEW_ENGINE.md).

## Phase 12 · Copilot

The [orchestrator](AGENTIC_AI_ARCHITECTURE.md) runs a closed set of local services, including non-persistent optimization previews. A separate endpoint checks explicit approval against an owner-scoped proposal. Browser recognition is optional. Reminders run only on demand. The provider gateway remains opt-in and does not control local tools.

## Phase 13 · local integration

Settings and Timeline now share the [integration API](../../src/app/api/integrations/route.ts). Calendar reservations are inputs to the versioned optimizer. Confirmed offline drafts create canonical rows and atomic receipts. The [registry](INTEGRATION_REGISTRY.md) separates local capabilities from hosted gates.
