# Strategy review · M18

Open Strategy review in Weekly analysis or Monthly review. Changing periods regenerates the review. The engine runs on demand without a background scheduler. A review contains a current context section and a dated comparison. Current context is not a historical reconstruction.

## Inputs and constraints

- Use the selected Monday-to-Sunday week or calendar month and its predecessor. Report logged days, checked work, habits, measured daily goal attainment and paired plan differences. Compare measured averages only under the [coverage rules](ROUTINE_REPLAY_ENGINE.md).
- For weekly or monthly goals, use the latest target effective by the earlier of today or period end. With no revisions, accept a legacy goal only if its update date was already in scope. Compare duration or distance targets to observed totals, including the count of measured dates. No observation means unknown.
- Use the existing validated Twin pipeline for current context. Display a supported difference or association if available with method limitations. Use observed, previously issued one-day forecast entries only. A missing forecast history does not become a zero error.
- Present simulation saves as hypothetical. An applied proposal reflects explicit acceptance and a plan write together. Restored proposals are identified by their current receipt. Replay reports checked, still-matching task tags separately. Active memory feedback requires collection and planning access. A reported follow-through is its own observation.
- Inspect applied strategies using the preceding and following seven calendar dates, excluding the application day. Require seven observations on each side and no unfinished dates. A later total minus an earlier total is descriptive. Interruptions, simultaneous commitments and other changes can explain it. Changes after application do not prove compliance.
- Count experiment findings only after the Lab revalidates its existing report. Only SUPPORTED_DIFFERENCE contributes to a supported count. Strategy acceptance is never treated as experimental support.
- Count current learning activities, confirmations and scored attempts by observation date. Current blocked objectives, due reviews, demonstrated objectives and due decisions are labeled as present context. Decision review counts refer to recorded outcomes at the time, including superseded reviews.

## Suggested actions and saving

Each suggestion contains a reason, evidence, limitation, action and destination. The service never calls approval, planning edits, memory activation or goal mutations. The user opens the existing workflow.

A saved review stores calculation version, period, aggregate comparisons, findings, actions, relevant event identifiers and source versions, generation time, classification and a digest. It omits the original journal prose, raw milestone descriptions, raw answers and task labels. The server regenerates and checks the preview revision before writing. Reopening recomputes the current digest. Changed inputs, deletions, new current context, different permissions or worker availability can conservatively mark a report stale. The API then withholds its body. The archive keeps its entry and original aggregate payload until explicit deletion or account deletion. A stale record is not silently rewritten. This design favors privacy and current validity over permanent historical detail. A maximum of 60 saved reports is supported.

The private worker performs the established statistical operations. No provider, model training, paid call or autonomous orchestration is needed.
