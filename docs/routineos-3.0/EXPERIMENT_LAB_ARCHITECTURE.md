# Personal Experiment Lab · M09

An experiment is a prospective, opt-in comparison for one account. The [template library](EXPERIMENT_TEMPLATE_REGISTRY.md) seeds a draft. Each assigned UTC date represents one opportunity to use a strategy and one daily endpoint. Time already logged, forecasts and simulation draws cannot become randomized evidence by importing them into a draft.

## Boundaries

1. [The workspace](../../src/app/experiments/page.tsx) uses the existing Aurora shell. Wizard, ProtocolCard, Calendar, Editor and Findings separate design, consent, observation and interpretation. The Command Center and My Day use a compact account index. A refresh reads current sources.
2. [The route](../../src/app/api/intelligence/experiments/route.ts) uses the application session. [Lab actions](../../src/lib/lab.ts) derive owner and classification, serialize writes per account, require the current row version and perform scoped database operations. Index and detail use a repeatable read. The aggregate keeps up to 56 assignments together to avoid a second event store.
3. [Source adapters](../../src/lib/labSources.ts) use existing study normalization, plan parsing, saved time reserves and Phase 7 capacity checks. A review produces a calendar. Activation rechecks against current commitments. Neither operation edits a plan.
4. [The private evaluator](../../intelligence-service/app/lab.py) receives numeric observations and design parameters over the existing authenticated Phase 3 transport. It has no database access. The Phase 6 experiments.py helper still runs hypothetical simulations. Its synthetic percentiles do not estimate uncertainty in a real trial.
5. Next.js verifies the response and persists the bounded result with evidence fingerprints. Changes to dependencies invalidate the result. A user may request a pending Phase 7 proposal after a supported difference. Its internal link binds experiment ID, version and evidence digest. The planner checks them at generation and again before applying.

## Failure boundaries

The worker is needed for assignment, evaluation and generating planner options. With the worker stopped and local configuration intact, users can still inspect records, edit drafts, log, stop or delete trials. Transaction failure preserves the previous state. Unavailable local configuration disables this local-only feature. No scheduler, background retry, provider call, preference write, policy update or memory adoption runs.

See [data](EXPERIMENT_DATA_CONTRACT.md), [assignments](EXPERIMENT_ASSIGNMENT_FRAMEWORK.md), [API](EXPERIMENT_API_CONTRACT.md), [methods](EXPERIMENT_STATISTICAL_METHODOLOGY.md) and [provenance](EXPERIMENT_EVIDENCE_FRAMEWORK.md).
