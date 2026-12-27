# Personal Time Budget Engine · M12

## Daily calculation

The [implementation](../../intelligence-service/app/simulation.py) uses whole UTC minutes. Only the current day loses elapsed minutes, rounded up so a partly consumed minute cannot be spent twice. Each later date has 1,440 calendar minutes. Calendar time to deadline sums unelapsed minutes from the scenario start through the included dates. It differs from usable capacity.

- Window minutes equal max(0, closing − max(opening, elapsed)). Capacity is the lesser of that window and the user’s gross available minutes. Use remaining amounts for today.
- Fixed time adds daily untimed commitments to the union of remaining exact fixed intervals. Touching endpoints do not overlap. Fully elapsed fixed intervals consume no future minutes. Enter distinct commitments only once.
- Protected minutes equal max(entered rest, planned sleep) + personal reserve. Unknown sleep completion means saved sleep stays reserved, even today. Other planned time uses the greater of workout minutes and unfinished exercise blocks plus unfinished personal and break blocks. Distance alone supplies no duration.
- Existing study uses the greater of planned study minutes and unfinished study blocks. Subtract today’s recorded study once and floor at zero. The proposal keeps that amount under add and drops it under replace. It never overwrites a saved plan.
- Flexible time before new work is max(0, capacity − fixed − protected − kept study − other). Requested study adds daily proposed study and extra timed study to kept study. Used minutes include requested study, other, daily and timed tasks, fixed and protected time.
- Free and over are the positive and negative parts of capacity minus used. Each day balances as capacity + over = used + free. Period totals sum each side separately. A spare Sunday does not cancel an overloaded Saturday.

## Feasibility and estimates

Over budget, overlapping timed items, conflicting fixed blocks, tasks outside the window or in elapsed time, study after the deadline and an expired unmet target are hard violations. Violations count distinct reasons on each date plus any expired target. A soft spare preference compares unused time against the requested minimum. Invalid minutes, dates and offsets fail input validation. Untimed totals cannot establish placement, dependencies or travel feasibility. The planner has no dependency graph.

Estimated study equals due study × rate / 100. A linked target uses recorded progress plus that estimate. The proposed target starts at zero. Shortfall is floored at zero. Without an entered rate, use the mean of capped actual/planned fractions for positive plans with study observations on the prior 28 dates. Require seven pairs and one in the prior week. Missing history yields unknown completion. A reached target still has zero shortfall. Infeasible estimates describe the requested load before resolving conflicts.

The weekday-28-v1 reference is eligible only on the next three dates with at least 14 measured days in 28 and an observation in the latest three. It uses matching weekdays when at least three exist, otherwise the rolling mean. No longer trajectory is extrapolated. Requested study above the recorded maximum is flagged.

## Worked example

Two 480-minute days each reserve 60 fixed minutes, 90 rest, 30 personal, 30 project and 120 study. Each has 150 spare minutes. At 75% execution, 240 due minutes yield 180 estimated minutes and a 20-minute gap to 200. A 100-minute daily cap leaves 230 over each day. See [tests](../../intelligence-service/tests/test_simulation.py).
