# Plan proposal lifecycle

## Inspect and generate

The [server](../../src/lib/optimization.ts) scopes all queries to the session owner and uses a source digest over current UTC date, selected plan records, relevant activity versions, weekly study goal and optional saved scenario. Generation reads a repeatable snapshot, validates the returned candidates and rechecks source versions before saving. A validated proposal stores the inputs and all alternatives together. A conflict or inconclusive search produces an explanation without an actionable record. A new proposal leaves the live plan unchanged.

## Review and approve

1. Review the original dates, minutes, preserved checked work, assignments, deferrals and constraints. The user can check freshness or reject the whole batch.
2. Apply Plan opens a separate confirmation with the selected strategy. Cancel returns to review. A decision request sends only the saved ID, strategy and affirmative confirmation. The assistant has no approval integration.
3. The Next.js handler loads the pending owner and source record in a serializable transaction with the same per-owner advisory lock as source invalidation. It checks versions and current elapsed time, reconstructs the effective tasks, validates all hard constraints and selects the stored alternative. Reusing an old version or decision fails.
4. The transaction updates existing owner/date plans by ID and previous updatedAt, or creates an absent date under its unique key. Existing plan IDs, unrelated fields, checked work and reserves survive. It rewrites planned totals, block arrays, stable tags, predecessor references and available clock metadata for affected dates. Deferred tasks remain visible in the proposal. Recorded routines and goal definitions are never updated.
5. Before values for the affected fields, chosen strategy and a post-apply revision are recorded in the same transaction. A forced second-day constraint error rolled back the first write. A race produced one success and one conflict.

## Restore and retention

Restore requires explicit confirmation, an applied record and the exact post-apply source revision. The restore guard excludes the original scenario because plan writes invalidate it. Later edits, recorded progress, a UTC date change or historical dates can prevent restore. Previously existing plans regain their old field values and receive a new update time. A plan created by the approved transaction is removed only when unchanged. A restored decision cannot be replayed. Previously invalidated Studio reports may require recalculation.

The [additive upgrade](../../prisma/upgrades/3.2-optimization-local.sql) adds the owner-scoped PlanProposal table with a cascading user foreign key, creation index, RLS, restricted grants and source-erasure triggers. Deleted routine and goal records purge the owner’s proposal history conservatively. A deleted plan purges proposals that read it as an original plan. Explicit hypothetical proposals are distinct from saved Studio rows. Removing the Studio source prevents later approval of a linked pending proposal. The library lists up to 20 pending and 12 recent decisions. There is no hosted retention policy or permanent outcome collection.
