# Multi-objective scheduling

## Baselines and alternatives

O0 is the unmodified synthetic assignment. It is audited under the same constraints as the candidates. O1 is deterministic priority-first greedy scheduling. A task becomes ready when its predecessor leaves the ordering queue. A deferred predecessor blocks placement. Required tasks and their prerequisite chains come first among ready tasks. All four strategies break remaining ties by shorter duration then stable ID.

| Strategy | Ready-task order | Placement preference |
| --- | --- | --- |
| Priority first | Descending priority, then due date | Earliest feasible day |
| Deadline first | Due date, then descending priority | Earliest feasible day |
| Minimal change | Existing before new, original offset, descending priority | Original day then earliest feasible |
| Balanced (O3) | Preferred, priority, due date | Study within goal period, then most free capacity, then date |
| Bounded search (O2) | Priority topological order | Enumerate legal days and optional deferrals |

Clock placement selects the first available gap or the latest qualifying gap for a late preference. A greedy failure is inconclusive unless the hard checks or complete search establish an impossibility. Every strategy uses whole tasks, so fragmentation is zero. Minimal change measures day changes and deferrals, without a penalty for within-day order.

## Exact search boundary

The isolated Python 3.11 environment lacks OR-Tools. The existing planner has one resource, up to seven dates, one predecessor per task, and no splitting. A small exhaustive search supports a checkable optimum without a new dependency or parallel pool. CP-SAT was not installed or benchmarked. Reconsider it if larger cases need stronger proofs or multiple resources and arbitrary precedence graphs become requirements.

For up to eight duration tasks, use a fixed valid topological order. Within one date the order can always follow that order when there are no clock constraints. Branch on every allowable date and on optional omission. The limit is 12,000 visited nodes or 80 milliseconds, whichever is reached first. The other strategies remain available when the search is ineligible or stops early.

Compare complete leaves lexicographically. Maximize total priority points, study minutes capped at the outstanding goal, then the number on time. Minimize original tasks shifted to another date or deferred. Then maximize preferred count, maximize assigned minutes and minimize the difference between busiest and lightest assigned loads. Each term retains its own units. Capped goal coverage is planned allocation. A separate execution assumption scales the displayed estimate. A tie retains the first enumerated result.

OPTIMAL requires exhausted search with a valid incumbent for this duration objective. FEASIBLE means independently valid without proof. INFEASIBLE requires a contradiction or exhausted search without a candidate. UNKNOWN means no proof or verified placement. The limited flag distinguishes search interruption. The overall batch reports feasibility if at least one candidate passes. There is no claimed optimality gap or universally best strategy.
