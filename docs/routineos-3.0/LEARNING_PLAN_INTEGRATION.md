# Learning proposals

Studio previews tomorrow in UTC. The API also accepts today through 30 days ahead. Consider available outstanding objectives and reviews due through the chosen date. Prefer a due review over a second study block for the same objective. Retain milestone and task context. A directly linked planner task already on the selected date suppresses an additional objective block. Authored tasks require the user to maintain their links.

Order by earliest review date, higher objective priority, earlier deadline, more incorrect answers, then stable ID. Ordinary objectives sort after due reviews. Scan in order and skip items that do not fit. The cap is six additions and 180 minutes. A selected approved study-block preference further limits item length. A personal reserve can only increase. A selected clock preference uses the existing planner mode.

The service inspects Phase 7 settings, retains existing work and submits required study blocks. Phase 7 checks hard constraints and validates returned candidates. A digest over scoped record versions, graph nodes and edge IDs is checked at proposal persistence and approval. Memory selection is separately revalidated against control version, eligibility and record version. Changes can conservatively invalidate an unrelated proposal. Only an explicit Planner approval can write a plan. Existing rejection and guarded restore paths remain available.

## Checkpoint 10B

Added learningProgress, learningRevision, optimization context checks and Lab contract, source, wizard, readings and result integration. Synthetic tests exercised missing outcomes, same-version scoring, interval changes, occupied time, changed evidence, pending approval and restoration. The initial trial fixture could not fit a late same-day start. The test now approves future dates and advances the synthetic assignments in isolated PostgreSQL. Production constraints remain unchanged. Real learning benefit is unknown. The next checkpoint was 10C for Studio and regression acceptance.
