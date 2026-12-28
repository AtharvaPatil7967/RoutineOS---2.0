# Sensitivity and disruption

Each [experiment](../../intelligence-service/app/experiments.py) starts again from the unchanged base assumptions and the same data cutoff. The report includes the base ledger, changed field, original and revised values, revised estimate and gap, deltas, available minutes, spare and overrun minutes, due workload, deadline, feasibility and violation count. Compare minutes in the same period. Missing estimates give null deltas.

| Single change | Interpretation |
| --- | --- |
| study | Minutes added to each selected date |
| days | Keep the earliest selected dates when shrinking and append earliest unused dates when growing |
| rate | Percentage point change to the original entered or eligible historical rate |
| available | Adjust the gross daily limit within the existing window |
| fixed or task | Adjust daily untimed commitment or daily task duration |
| target | Adjust the target while retaining any recorded weekly progress |

The signed adjustment must leave the new quantity valid. Zero change, missing starting values and out-of-range results withhold the sensitivity comparison. Capacity-only changes may affect feasibility without reducing the nominal study estimate. The engine never cuts a protected reserve.

## Separate disruptions

Skip the first selected recurring study session, remove a specified number of available minutes from day one, add a day-one commitment, defer day one's recurring task beyond the period, eliminate day-one capacity, or move the cutoff one day earlier. Explicit extra blocks remain in place. Losing a whole day can leave conflicts on that day. Deferred work is omitted from the window and has no new date.

For the [two-day example](TIME_BUDGET_ENGINE.md), 30 extra study minutes per date increase estimated completion by 45 minutes. A lost session reduces completion by 90 and raises the gap to 110. Losing two hours of capacity instead reduces total spare time from 300 to 180 minutes without changing the 20-minute gap. No causal inference or recovery action follows.
