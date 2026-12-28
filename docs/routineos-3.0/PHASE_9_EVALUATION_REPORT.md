# Phase 9 engineering evaluation

All fixtures use disposable PostgreSQL, synthetic accounts and local computation. They check known input/output behavior. No estimate of personal improvement or population-level accuracy follows from these assertions.

## Contract tests

[Nine new application tests](../../tests/memory.test.ts) cover the following rules.

- Saving and confirmation are distinct from activation.
- Opposing overlapping preferences suppress both values. Disjoint day types choose the applicable record.
- Associations and unsupported trial statuses cannot provide planning guidance.
- Expired, unconfirmed, rejected, disabled, superseded and invalidated records are excluded.
- Typed actions reject owner, classification or lifecycle overrides and arbitrary planner instructions.
- Hierarchy direction, relationship names, traversal limits and search bounds are validated.
- Goal proximity ranks first, evidence is minimized and simulation filters incompatible entries.

## Integrated fixtures

[Browser and PostgreSQL checks](../../tests/memory-ui.mjs) use the same authenticated routes as the application. Phase 8's [experiment fixture](../../tests/lab-ui.mjs) supplies evaluated records. The lab fixture shifts only synthetic trial dates and exercises the original comparison and invalidation paths.

| Scenario | Expected verification |
|---|---|
| Supported 16-day paired trial | Preserve effect +15 minutes, exact p 0.0078125, eight A observations and protocol revision 1. Confirmation alone returns no planner context. |
| Edited trial source | Old memory becomes stale. Recalculation with uniform minutes is inconclusive. Activation refused. Removing all readings yields NO_RESULTS and still cannot activate. |
| 80 dated Twin readings | Known weekday/weekend contrast produces an observed pattern. Changing an underlying routine clears the stored evidence and makes it stale. |
| Early versus late | After confirmation both show conflict. Supersession retains the choice. A later scope change removes approval. |
| Explicit 30-minute block | Only an approved request creates a pending required study block. Existing plans do not change. A correction to 35 minutes makes the prior approval fail. |
| Fresh planner decision | Explicit approval produces an independent daily plan and decision. Linking its task and restoring the proposal removes the canonical task link. |
| Goal revision and deletion | A goal edit invalidates goal evidence. Deleting its representation preserves the original. Deleting the source removes dependent nodes. |
| Malformed or untrusted text | Forged owner and category fields fail. A script-like personal note is excluded from scheduling. |
| Graph integrity | Reject unknown, cross-account, cyclic, reverse hierarchy and duplicate symmetric links. Trace four levels of work. Bound narrow views and remove incident links on deletion. |
| Privacy | Defaults off, rejected and disabled records excluded, source mismatch hidden, test role cannot read another owner's rows, expired item excluded and deletion removes feedback. |
| Worker stopped | Twin candidate request fails closed. Explicit entries and local graph reads remain available. |

The browser flow includes opt-in use of numeric memory in a simulation draft, confirmation and conflict review, privacy controls, selection, a goal trace, zoom and keyboard dependency inspection. The [visual matrix](PHASE_9_VISUAL_ACCEPTANCE.md) and [performance measurements](PHASE_9_PERFORMANCE_REPORT.md) separate those checks from test counts.

## Limitations

These are deterministic cases with known classifications, not a labeled real-world evaluation dataset. The tests do not establish semantic contradiction detection in free prose, the benefit of the selected strategies, physical-device accessibility or a safe production role configuration. No live model, unrestricted agent, reinforcement-learning policy or externally stored knowledge was tested.
