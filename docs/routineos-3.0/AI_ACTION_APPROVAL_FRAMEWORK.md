# Action approval

The server constructs a strict draft from the question. A saved assistant message contains the immutable proposal, request UUID, affected date, permission, previous version or new-record marker, before and after values, expiry and state. Generation writes the chat turn only. Expiration is ten minutes.

POST /api/copilot accepts a message ID, its exact request UUID, a decision of approve or reject and a literal true confirmation. It never accepts replacement data. The server re-reads the assistant message through its owner conversation. It requires a single pending preview. Approval checks time, current domain version, constraints, permission and the material diff. A serializable transaction writes the domain change and conditionally transitions the receipt. A duplicate, concurrent revision or unexpected owner cannot apply it again. Rejection closes the receipt without a domain write. Refresh after a conflict.

| Request | Supported effect |
|---|---|
| Study or exercise with an explicit duration | Replace that day's total. A specified subject replaces the subject. Recalculate the score with existing weights. Preserve unrelated data |
| Completed workout without a duration or a count of completed tasks | Append a note. Do not invent minutes or mark arbitrary task IDs complete |
| Weekly study goal | Create or change the canonical cross-subject target in hours with dated goal history. A named topic does not narrow the goal |
| Dated revision with minutes | Create an untimed study block on a date with no existing plan. Use My Day for populated dates |
| Scheduling, recovery, Learning, Lab or Memory | Review source evidence and move to the owning workspace. Only its authorized controls can generate and apply the detailed proposal |

New routine rows use partial status. A planned or missed day requires manual review. Reversal of simple changes uses the relevant editor. Phase 7 keeps its own guarded restore flow.

## Checkpoint 12B

Changed the assistant API, new control API, actions.ts, contract.ts, Prisma schema, 3.7 upgrade, isolated launcher and integration harness. Synthetic checks exercised owner binding, rejected changed arguments, enforced one winner in a concurrent approval, blocked stale approval and confirmed a dated goal. A multi-tool persistence failure was uncovered in integration and tracked through final verification. Complex changes remain in existing approval workflows. Next checkpoint was 12C, voice and opt-in interventions.
