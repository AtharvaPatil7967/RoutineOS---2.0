# Adaptive routine recovery · M08

Recovery adapts to an explicit disruption and a fresh reading of remaining work. The user opens My Day, chooses a date and horizon, loads the plan, adds or reviews whole tasks, then selects Recovery mode. A forecast is contextual evidence only. There are no automatic alerts or background reschedules.

## Event semantics

The proposal ID identifies one event and its competing responses. Hypothetical is the default. A user may mark a disruption as confirmed. The unchecked-today option requires an actual open block on today’s plan. An unchecked item alone cannot establish that a session was missed.

| Change | Applied to the hypothetical input |
| --- | --- |
| Missed task or cancelled session | Earliest placement becomes the day after its original date, or after day one for an added task. It can be deferred if optional. |
| Less time | Subtract minutes from the first date’s gross cap and floor at zero. |
| New commitment | Add the entered duration to first-day fixed reserves. |
| Task overrun | Add positive minutes to the selected estimate, up to 480 total. |
| Delayed start | Advance the first opening by the entered minutes, capped at midnight. |
| New deadline | Replace the selected due offset from a one-based day supplied in the UI. |
| New priority | Replace the selected priority with an integer from one to five. |

Changes are visible before a decision. No automatic splitting, cancellation of recorded work, reduction of mandatory minutes, goal change or deadline extension occurs. Required work remains required until a user marks it optional. If no capacity remains, optional tasks can all be deferred. A missing required placement cannot be approved.

## Trade-offs and outcome evidence

[Strategy comparison](MULTI_OBJECTIVE_OPTIMIZATION.md) shows accepted workload, priority sum, tasks scheduled by their deadlines, date changes, deferrals, spare capacity and study implications. A study estimate uses the Phase 6 formula of planned minutes by the cutoff times the entered or eligible saved rate. An unlinked target or unavailable rate stays explicit. A Studio handoff uses a fresh add-mode scenario with a positive deadline, up to 480 minutes per recurring activity and only fixed timed blocks. Refresh stale inputs in Studio. Other task categories are named in their label and mapped to personal blocks except exercise. Scenario study and task minutes are optional additions. No simulation implicitly becomes an actual plan.

For an approved strategy the proposal history matches current block IDs on assigned dates and counts checked flags. It shows measured study minutes and observation count through today for the period. These are current observations and can include previously completed work. Manual edits may break linkage. Missing records cannot establish failure. Approval or rejection is a decision, without causal evidence or an effectiveness label. No adaptive model, experiment or historical disruption row is created.
