# Constraint framework

For each selected date, usable time starts at the later of the requested opening, existing approved window and the next whole unelapsed UTC minute. Closing and gross availability respect the tighter saved limit. The server retains the greater of requested rest, saved protection and planned sleep. Personal protection and fixed amounts also respect saved floors. Confirm remaining amounts when planning today.

Subtract rest, personal, daily fixed time, exact fixed intervals and retained non-movable work from the lesser of window length and gross capacity. An interval already over is excluded. The elapsed portion of a crossing commitment is clipped. Remaining overlaps or out-of-window commitments cause an explicit conflict. Contradictory windows and negative reserves never receive a schedule.

Existing planned totals beyond block minutes are retained. Completed blocks keep their checkbox state and original date. When actual study or workout totals are positive the corresponding blocks stay on that date, since the aggregate cannot identify the completed task. Remaining category minutes subtract the greater of recorded and checked minutes once. Existing untimed breaks and personal commitments are kept. A partially observed timed block still in progress can require manual review. Completed work cannot be reassigned. The original 16-block and 1,440-minute storage limits remain in force.

## Validation

- Check references, unique IDs, positive duration, due offsets and cycles before placement. Verify mandatory prefixes against cumulative capacity. A mandatory task whose release follows its deadline is impossible.
- Enforce the daily cap, slots, storage room, dependencies and deadlines at placement. Whole-task deferral is permitted only for optional tasks. A required dependent makes its prerequisite necessary.
- Check every returned schedule independently in Python, then in TypeScript. Reconstruct totals, occupied time, predecessor order, assignment identity, deferred set and protected capacity. Reject overlapping timed work, invented times, duplicates, altered durations, missing required work or mismatched summaries.
- Before writing, reread current sources and revalidate feasibility at the current minute. Changed source versions require a fresh proposal. The database write path preserves checked blocks and unrelated fields by construction.

Preferences govern ordering and tie breaks only. In duration mode order within a date represents precedence without a claimed clock time. Fixed and protected totals with no location in time remain duration reserves, so feasibility cannot establish actual travel or rest placement. See [verification](PHASE_7_EVALUATION_REPORT.md).
