# RoutineOS · technical evaluation of a personal planning loop

## Abstract

This study of implementation behavior examines whether recorded evidence can support predictions, feasible proposed changes, explicit approval and later review. We used generated time series, independently checked scheduling cases, synthetic account workflows and negative authorization tests. No participant records were used. Statistical forecasting remained enabled. Limited scheduling comparisons favored search on one constrained instance. Neither result establishes a personal outcome.

## Problem and existing work

A tracker can describe time spent while leaving a user uncertain about what to schedule, what changed and how to assess a suggestion. [Li, Dey and Forlizzi’s personal informatics model](https://www.cs.cmu.edu/~jhm/Readings/2010-ianli-chi-stage-based-model.pdf) discusses how collecting and reflecting on data can support action across iterative stages. RoutineOS implements a specific design for that transition. Forecast evaluation uses the principle of [rolling forecast origins](https://pkg.robjhyndman.com/forecast/reference/tsCV). The [CENT reporting statement](https://www.bmj.com/content/350/bmj.h1738) is a reference for transparent single-person trial reporting. This application is a productivity tool. The comparison is selective, with no claim of exhaustive prior-art review or priority.

## Objectives and methodology

[Architecture](FINAL_SYSTEM_ARCHITECTURE.md) separates private observations, bounded computation, versioned proposals and user decisions. The implementation contribution is connecting source-linked estimates to approved mutations, recorded outcomes and revocable context within a single personal workspace. No new statistical estimator is claimed.

|Research question|Engineering observation|Unanswered outcome|
|---|---|---|
|How reliable are predictions?|Six synthetic time-series families, three horizons each, chronological gates and observed coverage. [Results](FINAL_ML_EVALUATION.md).|Future personal error and coverage|
|Can a schedule respect the supplied constraints?|Twelve disruption cases and an independent three-task control. [Ablations](BASELINE_AND_ABLATION_RESULTS.md).|Actual adherence|
|Can recovery preserve commitments?|Original work, elapsed time, revisions, approval races, rollback and stale proposals tested.|Incremental recovery effectiveness|
|Do assignment and analysis behave as specified?|Fixed seed and paired shifts, missing support and inconclusive cases.|Causal effect of a chosen intervention|
|Can evidence control adaptation?|Confirm, conflict, change source, retrieve, disable and synthetic-source boundaries tested.|Preference usefulness|
|Does progress require evidence?|Lecture-only, scored, corrected and due-review fixtures.|Long-term retention|
|Can the assistant select bounded tools?|[Routing and authorization](FINAL_AGENTIC_AI_EVALUATION.md) with twenty requests and eight abstention cases.|Unscripted user success|
|Can services fail privately?|Separate outage probes, access denials, restore comparison and approval controls.|Hosted isolation and operational resilience|

## Experimental setup and engineering findings

One Windows laptop ran a production-mode local application, private Python worker, disposable PostgreSQL and Chromium. [Performance](FINAL_PERFORMANCE_REPORT.md) reports sample sizes. [Acceptance](FINAL_MODULE_ACCEPTANCE_MATRIX.md) links each domain to its suite. Reproduction uses the [verification guide](CI_CD_GUIDE.md).

* Simulation checks included a two-day 960-minute ledger, overlap counted as a union, invalid intervals, changes to editable inputs, deterministic seeded sampling, sensitivity checks and unsupported-distribution abstention.
* The paired experiment fixture fixes assignment seed 17. Eight pairs with a uniform +15 shift have a two-sided extremal fraction of 2/256. A missing first B leaves seven B observations averaging 448/7. The engine withholds that paired test. Zero differences and insufficient practical change remain inconclusive.
* Memory proposals retain source and evidence. Mismatched source, stale evidence or disabled use excludes planning context. Synthetic findings cannot authorize personal memory. Confirming a preference establishes permission and intent only.
* A lecture-only fixture records 135 minutes and zero demonstrated objectives. The scoring control yields two correct out of three objective questions independently of two self-ratings. Dependency cycles, review intervals, gaps and edited observations are checked. Replay and timeline tests preserve source distinctions. Decision outcomes use recorded criteria. Strategy comparisons depend on coverage.
* The final local run passed 141 application checks, 84 Python tests and ten synthetic journeys. No human outcome was measured.

## Threats to validity and conclusion

Generator families are deliberately simple. Repeated synthetic days are dependent. Known fixtures and authored intent phrases invite selection bias. Browser and timing samples are local, and mocked providers bypass real model variability. Treating missingness as success, or approval as execution, would bias a personal comparison. No retrospective personal evaluation or prospective study began. [Future protocol](PROSPECTIVE_VALIDATION_PLAN.md).

The results support reproducibility of the tested software behaviors. The additional value of B4, the effect on learning and decisions, and generalization to other users remain unknown.
