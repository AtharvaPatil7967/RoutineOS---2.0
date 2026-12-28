# Routine Replay and comparison

Open /calendar?life=replay&date=2026-02-28 or use Replay date on a timeline event. The date selector and adjacent-day controls request a fresh reconstruction. Timestamped entries have previous and next controls. Date-only observations remain grouped separately. Missing timestamps disable sequencing for those records. No artificial playback clock is used.

## Original and latest plans

On insert, a local trigger records numeric study, workout, sleep and running targets only. Existing plans receive no retrospective backfill. If no snapshot survives, the plan date changed or the plan does not exist, the original is unavailable. Original task text and exact schedules are not reconstructed. The latest visible task list comes from validated blocks with checked keys. Plans deleted and recreated have new identities. Recovery proposals retain their explicit event origin, status and strategy, with deferrals from the selected applied candidate. Earlier applied proposals describe historical decisions, not a guarantee that assignments still exist.

## Denominators

- Latest tasks show checked non-break blocks divided by all current non-break blocks. Unchecked means no recorded check.
- Habits use done divided by done plus missed observations. Skipped or unknown dates are excluded.
- Daily goals use reached divided by eligible measured targets with an effective positive threshold. Supported units include study and sleep minutes, workout minutes and run distance.
- The day delta is recorded minus latest target in the same units. The report study delta sums only paired dates. Absence remains null and a measured zero is retained.
- Completed focus sessions provide configured timer minutes. Focus and Learning never increase routine totals. A cancelled timer has no assumed duration.
- Logged dates count non-planned routine rows over calendar dates. A row does not imply every field was observed.

## Comparisons

Use two days, calendar weeks or months, or custom inclusive endpoints. The Phase 4 date and study helpers normalize values. Each bar shows a total and the number of observed dates. Daily-mean change equals the second period mean minus the first. Require both periods to be finished, disjoint and fully measured for that metric. Unequal month lengths are compared only by fully observed daily means. Partial or overlapping windows display descriptive totals without a change estimate.
