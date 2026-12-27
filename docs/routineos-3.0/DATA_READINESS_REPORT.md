# Historical data and ML readiness

## Phase 3 update

The [quality framework](DATA_QUALITY_FRAMEWORK.md) now reports ten task-specific assessments on demand from the Intelligence Hub. [Synthetic dry-run testing](HISTORICAL_DATA_IMPORT_GUIDE.md) preserves missing and zero values independently. Genuine personal-data validation remains **blocked**. The approximate 292-day claim has not been verified. The historical findings below remain the Phase 0 baseline.

## Data examined

An offline copy of the existing isolated PostgreSQL cluster under `scratch/local-workspace/data` was inspected. The source data directory matched the local launcher, the former postmaster was inactive, and `pg_ctl status` confirmed it was stopped before and after copying. The audit used PostgreSQL single-user mode with default read-only transactions on the copy and emitted only aggregate values. No raw rows, subject names, journal entries, or account identities were read into the report. The temporary database copy was removed after the query. The synthetic integration fixture is independent.

| Check | Observed on existing local database |
| --- | --- |
| Total daily routines and non-demo daily routines | 0 and 0. No verified historical date range or active-day count. Duplicate owner/day count was 0 in an empty table. |
| Study, sleep, exercise and rest coverage | No observations. Study distribution, leave frequency, measured zero rate and completeness are unavailable. |
| Plans and study actual matches | 0 non-demo plans and pairs. |
| Habits, goal targets and focus | 0 non-demo habit checks, goals, revisions, and focus sessions. No repeated task-level duration or subject labels. |
| History of edits and consistency | No routine updates to measure. No temporal consistency inferred from an empty sample. |

The prior [upgrade verification](../../UPGRADE_VERIFICATION.md) and [release readiness](../../RELEASE_READINESS.md) record different historical counting scopes, including 299 routines in a prior tracking snapshot. The Phase 0 brief cites about 292 active days. None identifies the current isolated local population. No production, backup contents, or private workbook contents were queried. A user-authorized, isolated, provenance-labeled copy is required to verify those historical claims.

## Semantics and leakage controls

A day without a row is missing. A row with a NULL field has an unobserved measure. A recorded zero is an observation. Legacy Leave may coexist with NULL distance and duration. Counting absent dates as failed habits, dropping known zeros, or collapsing all rest to disruptions changes labels. Reuse [durationUtils](../../src/lib/durationUtils.ts) and [behavior.study](../../src/lib/behavior.ts#L64) to normalize mixed legacy hour/minute fields. Daily study subject is free text at day granularity. Focus minutes can represent timer configuration rather than uninterrupted task effort. Plan blocks use JSON and lack durable task linkage. Historical goals require an applicable revision. Routine and plan edits replace data in place and write updatedAt. Prior values and the exact plan known at forecast time are generally unrecoverable. Habit pause/schedule histories also lack revisions.

Keep occurrence, source capture, transaction time, local day, timezone provenance and approved feature cutoff distinct. Build a complete civil-date spine and explicit masks, bind revisions to inference time, and mark historic snapshot availability. Exclude future goal revisions, final week features, post-outcome edits, later notes, post-acceptance plan changes and target-derived scores from inputs. For uncertain historic inputs use a descriptive-only view or a leakage sensitivity analysis. Keep synthetic/demo data out of personalization, holdout and cross-owner aggregates. Compare import-level totals and duplicate/coverage metrics privately before use. Never silently infer timezone or unseen values from present preferences.

## Target readiness

Statuses apply to the current isolated evidence. Descriptive paths are available in code and with fixtures, with no person-specific effectiveness evidence.

| Target | Required features and label | Available and missing | Baseline and evaluation | Readiness |
| --- | --- | --- | --- | --- |
| Study-hour forecasting | Prior observed minutes, weekday, coverage; observed future-day minutes and complete-week total | Schema supports minutes/hours and civil date, real rows absent. Need date consistency and dense observed windows. | Last comparable weekday and rolling median; walk-forward MAE, MASE where denominator valid, bound coverage and width. | BLOCKED |
| Weekly goal completion | Effective target known at issue time, elapsed time, observed progress/coverage; end-of-week attained flag | GoalRevision and logs in schema, no paired real periods. Need dated revisions and explicit incomplete label policy. | Smoothed historical attainment and extrapolation, walk-forward Brier skill and reliability. | BLOCKED |
| Task duration estimation | Stable task ID/class, past actual effort, interruption/censoring; actual elapsed effort per completion | Focus subject/task labels exist, no linked tasks, reliable interval effort or real repeats. | Median and quartiles per task class with fallback, group by task and time-split to prevent near-duplicate leakage. | ADDITIONAL DATA REQUIRED |
| Plan adherence prediction | Pre-execution plan snapshot, task links and constraints; matched plan-to-actual completion/tolerance | Daily plan/actual summary in schema, no real pairs or historical version snapshots. | Report matched-day adherence before prediction, then chronological Brier/precision-recall. | ADDITIONAL DATA REQUIRED |
| Routine disruption detection | Expected personal pattern, schedule/rest, exposure; confirmed material disruption | NULL and Leave supported, no confirmed disruptions or change reasons. | Median absolute deviation or rules with user-confirmed events, alert precision/recall and delay. | ADDITIONAL DATA REQUIRED |
| Habit completion prediction | Historical schedule revisions, planned occurrences and explicit checks; done/missed with unknown separately | Habit and HabitCheck exist, no measured checks and no schedule revision history. | Smoothed weekday or habit rate, rolling calibration and coverage against explicit outcomes. | ADDITIONAL DATA REQUIRED |
| Behavioral pattern discovery | Measured pairs, coverage, weekday/context; transparent association rather than supervised label | Summary and Pearson support, usable on synthetic data. Need real pairs, confounders and support. | Rank and paired correlations with block resampling, support threshold and temporal stability. | DESCRIPTIVE ANALYTICS ONLY |
| Personal experimentation | Consent, preregistered hypothesis, random assignment, actual exposure and flags; defined outcome | No assignment, treatment, compliance or experiment outcome entities. | Blocked crossover or permutation test with prespecified exclusions, carryover and uncertainty. | ADDITIONAL DATA REQUIRED |
| Adaptive recovery evaluation | Captured event, eligible options, chosen action, constraints and as-of state; later adherence and time-to-recovery | No outcome-linked recovery decisions or eligible control periods. | Rules baseline and matched descriptive comparison, prospective allocation if appropriate, monitor burden. | ADDITIONAL DATA REQUIRED |
| Learning retention modeling | Item ID, prior exposures, quiz attempts and elapsed time; delayed recall correctness | Study subject is aggregate, no attempts or revision schedule. | Transparent spaced repetition heuristic and chronological holdouts, log loss/Brier and delayed recall. | ADDITIONAL DATA REQUIRED |

Collect a minimum viable event schema before Phase 5, with optional consent and manual-entry baseline. Start with study days and effective goals, then plan snapshots, task effort, explicit habit schedules and rest markers. Require enough resolved chronological windows or positive/negative outcomes before personalized probabilities. Phase 0 ran no predictive training.
