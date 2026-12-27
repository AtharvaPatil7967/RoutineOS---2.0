# Assignment and consent

The first date must be today through 90 days ahead when reviewed and approved. Set 2–28 pairs, a minimum from 2 through the pair count per arm, and zero or one intervening washout day. The maximum window is 111 calendar days. Only assignment dates count toward the endpoint.

| Design | Sequence | Interpretation |
|---|---|---|
| Randomized pairs | One independent AB or BA draw for each pair with Python Random(seed).choice | Eligible for paired randomization analysis after the full window and all gates |
| Fixed crossover | Repeat ABBA, truncate to the planned length | Descriptive, possible time and order bias |
| Manual | Exactly one A/B letter per date, both minimums met | Descriptive, subject to selection bias |

Next.js generates a seed once. A preview persists the actual ordered sequence. Repeated approval or reassignment is rejected. The worker reproduces the sequence at analysis and rejects altered letters, dates, reordering and duplicate observations. A deliberate draft revision requires fresh review. Creating multiple trials to search for favorable assignments can still bias interpretation.

## Feasibility and consent

The protocol specifies gross available time, protected rest and personal minutes, additional fixed commitments and the minutes needed for either strategy. The server checks saved planning windows, timed busy intervals, plan quantities and outstanding blocks with the shared planner budget model. Already approved or paused experiments reserve their assigned dates. Both review and activation check again under a per-owner write lock.

These are daily capacity checks. Free text such as “morning” cannot enforce a particular clock time. Users must review slot fit, eligibility and carryover. A gap offers time between activities without proving that carryover has ended. The preview does not reserve time on the planner. Stopping or missing days carries no penalty. Pausing through resumption excludes those UTC days. Missed days are never reassigned or replaced to change results.

See [methodology](EXPERIMENT_STATISTICAL_METHODOLOGY.md) and [API](EXPERIMENT_API_CONTRACT.md).
