# Configurable spaced review

Default steps are 1, 3, 7, 14 and 30 UTC calendar days. Accept one to ten strictly increasing positive day intervals up to 365. The first due date uses step zero unless the user selects today or later.

| Action | New step and due date |
|---|---|
| Full | Advance one, capped at last |
| Partial | Move back one, floored at first |
| Again | Return to first |
| Missed | Keep step and retry tomorrow, only when due |
| Reschedule | Keep step and use the requested date |
| Dismiss | Close the item and retain history |

Rates use the observation day as the base. A user override takes precedence. A shortened interval list clamps the current step. Each update checks the expected version and appends date, prior due, new due, outcome and intervals. A stale update fails. History is bounded at 500 changes per item. Overdue items remain available and do not silently become failed recall. The schedule is a user-adjustable heuristic without a calibrated forgetting model.
