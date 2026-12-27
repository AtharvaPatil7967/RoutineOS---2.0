# Orchestration and failure handling

One user turn selects a fixed ordered list, with no recursion, at most five distinct invocations, one level and zero retries of registered tools. Each has a seven-second wait limit inside a shared eighteen-second budget. The dispatcher stops after timeout and checks cancellation between calls and before storing a response. An already issued read can finish within the source service's own timeout. No background planning loop runs.

The router recognizes explicit questions, asks for clarification on ambiguous drafts and otherwise delegates to the established fact coach. The recovery workflow reads the period goal, Twin, planner budget, forecast and recovery options. For movable work the optimizer checks an unsaved alternative across today and tomorrow, optionally with an explicitly stated loss of minutes. It uses the same validated solver as the standard proposal path. With no movable work the assistant checks pending proposals. Collection can abstain independently for each. The user must inspect constraints and choose a strategy in My Day. A simulation is always hypothetical.

Requests use a strict question schema and a 2,000-character question limit. The chat route limits twelve attempts per minute per account. The tool envelope is bounded to 18,000 serialized characters. Request UUIDs are indexed as owner-scoped digests for replay rejection. The tool receipt retains a separate random ID, workflow, UTC time, classification, disposition, references and elapsed milliseconds. No tool can call other tools through this interface.

## Checkpoint 12A

Changed contract.ts, tools.ts, provider.ts, the assistant route and fixture configuration. Verified private PostgreSQL and worker startup, routing cases, argument denial, card validation and the build. The initial compiler pass exposed a union-narrowing issue in intervention consumers. Explicit property guards resolved it. Provider availability is configuration-based. Live acceptance is pending separate authorization. Next checkpoint was 12B, conversation context and approval.
