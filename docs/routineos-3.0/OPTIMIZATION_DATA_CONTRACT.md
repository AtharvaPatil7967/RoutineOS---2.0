# Optimization data contract

[Zod definitions](../../src/lib/optimizationContract.ts) define the browser boundary. [Pydantic definitions](../../intelligence-service/app/optimization.py) define the reduced private request. Both reject extra properties. The server sets the owner and classification. Version 7.0 uses UTC civil dates, whole minutes and half-open exact intervals.

| Group | Accepted values and provenance |
| --- | --- |
| Range | start is today through today + 28. length is 1–7. scenario is null or an owner-scoped, validated Phase 6 snapshot ID. |
| Source revision | Digest of UTC date, scoped ordered plans, relevant observed records and goal revisions, plus the optional scenario. Includes manual field changes. No raw account key in worker results shown to the browser. |
| Limits | available is the gross daily cap. opening and closing are minute offsets within 0–1,440. rest, personal, fixed, up to 12 timed fixed blocks and saved reserves consume capacity. |
| Tasks | At most 50 tasks with unique ID, 1–80 character label, kind, 1–480 minutes, priority 1–5, required flag, optional predecessor ID, preferred flag, original offset or null, and inclusive due offset. Study, exercise, personal and break map to existing planner categories. |
| Placement | Duration mode returns an ordered day allocation with null clock. Clock mode uses a specified window and an early, late or neutral preference. Effective earliest offsets reflect any disruption. |
| Goal and estimate | Weekly study uses the latest eligible effective target, observed minutes and a Sunday boundary. A proposed scenario target starts from zero with its own deadline. Eligible saved scenario rates or an explicit percentage support conditional completion estimates. Without one, only allocations are reported. |
| Disruption | One typed event per set of alternatives. Origin is hypothetical, user-confirmed or a verified unchecked task today. The proposal ID identifies the event within this batch. |
| Output | Status, issues, strategy attempts with limit flags, assigned rows, deferred IDs, priority sum, due study, capped goal coverage, count on time, changed dates, preferred count, workload spread and daily unused capacity. |
| Persistence | Local owner, source, recorded creation and decision times, proposal input and alternatives, original source dates, accepted strategy, before values and post-write revision. |

Original planner block keys include position, category, label and minutes. Stable internal IDs derive from plan ID and original key, or are assigned to new tasks. Approved metadata retains IDs, predecessor, deadlines, priorities and optional assigned clock. Checked keys are recalculated if positions change. Manual structural edits can invalidate the metadata mapping.

## Evidence limits

Actual logs, checked blocks, planned durations and hypothetical additions have separate meanings. There are no eligible learned task-duration models or independent elapsed-duration series. No synthetic estimate enters the personal training pipeline. No daily total becomes a precise timestamp. The Studio reference carries snapshot name, cutoff, classification, saved rate and eligible Phase 5 daily baseline values. No worker artifact is required for retrieval.
