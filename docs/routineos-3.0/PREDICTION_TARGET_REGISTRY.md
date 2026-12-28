# Prediction targets · 5.0

All dates are UTC. A live issue uses only records known at the server timestamp. Retrospective examples use the last instant of the origin date. A date without a measurement supplies no outcome. A recorded zero is an observation. All inference uses a single signed-in owner's source class.

| Target | Outcome and horizon | Inputs and support |
| --- | --- | --- |
| P01 | Recorded minutes on day +1, +2 or +3 separately, bounded by 1,440. | Measured study dates through origin, prior week and month, weekday, target calendar day. Require 14 measurements in 28 dates and a recent observation. |
| P02 | Monday to Sunday study, through the coming Sunday or a new week when issued Sunday. | The measured prefix through today is provisional. Require a complete prefix and three prior fully observed weeks. Estimate the remaining suffix using corresponding days in up to four recent complete weeks. Exclude partial outcome weeks. |
| P03 | Attainment of the effective weekly study target on Sunday. | Show arithmetic pace and historical rate only. Revised or backfilled targets and missing historical versions prevent a validated probability. Recompute the effective goal on each request. |
| P04 | Elapsed minutes of one completed task in its category. | Require independent task labels. The planner stores estimates and completion flags. Accept a supplied estimate with an explicit label. Never substitute daily or focus totals. |
| P05 | Fraction of a positive daily study plan attained, capped at one per measured date. | Mean of matched daily fractions on completed dates as a baseline for the next positive plan. Exclude missing, disputed, zero or removed plans. Latest saved revisions may be retrospective. |
| P06 | Observed adherence reduction or an estimated shortfall against the next recorded plan. | Label stale evidence separately. No verified interruption labels exist for learning a classifier. |

No explicit free-time budget is present in the current planner projection. A scheduled target does not establish a capacity limit. Forecasts assume no additional availability constraints. Eligibility, retrospective coverage and risk definitions are recorded separately.
