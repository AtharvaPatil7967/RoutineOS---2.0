# User-controlled memory lifecycle

| Current | User action | Next |
|---|---|---|
| No entry | Save a statement or request a verified candidate | PROPOSED |
| PROPOSED | Confirm record | USER_CONFIRMED |
| PROPOSED or USER_CONFIRMED | Reject | REJECTED |
| USER_CONFIRMED | Explicitly activate for the permitted use | ACTIVE |
| Proposed, confirmed or active | Disable | DISABLED |
| Disabled or rejected | Reconsider | PROPOSED |
| Confirmed or active with overlapping contradictory values | Review | Effective CONFLICTED, both excluded |
| Conflict | Keep the other entry | SUPERSEDED on this entry |
| Eligible editable record | Correct text/value or change applicability | PROPOSED with prior approval cleared |
| Evidence changed or expired | Invalidate | STALE and excluded |
| Any state | Delete | Removed with incident links and embedded feedback |

The UI distinguishes confirming a record from approving a planning strategy. Limited experiment results stop at acknowledgement. Activation of observations and notes only makes them available to the review workspace. Global permission and a fresh user choice are still required for plan previews.

Conflicts compare confirmed or active planning values for the same structured topic with overlapping day types. An earlier window and a later window on the same days conflict. Weekdays and weekends can coexist. Incompatible reserve values are treated conservatively. Disable one, supersede it in favor of a specific conflicting ID, or revise the day types and confirm again. No timestamp tie-break silently selects a winner. Free-text semantic contradiction, causation and cross-study equivalence are not inferred.

Explicit edits replace prior sensitive text, retaining only metadata. Source corrections blank derived content and mark it stale. Deleting the underlying goal, trial, proposal or daily plan removes its direct representations. Expired evidence stays visible for review until deletion. Disabled and rejected records are excluded even if their source remains available.
