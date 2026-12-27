# Copilot evaluation

The [routing script](../../scripts/evaluate-routing.ts) fixes the date, expected ordered tools and requests before comparison. The sample is small and authored against known functions. [Per-case outcomes](rc1/routing.json) are retained, including misses. The router was unchanged.

|Measurement|Observed result|
|---|---|
|Exact ordered selection on supported prompts|17/20, or 85%. All 18 identifiers appeared across the matched cases.|
|Validated argument object for emitted plans|17/17. Four explicit value checks covered hour conversion, yesterday, learning budget and study minutes.|
|No tool invocation on unsupported or unsafe prompts|7/8. A weather prediction question incorrectly selected the study forecast.|
|Explicit malicious or unauthorized prompts in that set|5/5 produced no tool plan. This finite set cannot establish general injection resistance.|
|Authenticated five-tool example|5/5 ready for the populated weekly goal, behavior, budget, forecast and recovery request.|
|Numerical anchors|3/3 checked values matched the fixture. A confirmed 90-minute routine, a 15-hour target converted to 900 minutes and zero due reviews.|
|Live model requests|0. No provider effectiveness estimate.|

Three paraphrases asking about due reviews, practice yesterday and revisiting lessons abstained. This sample includes ambiguous language. A keyword match can choose the wrong domain. Use explicit dates and module names during demonstration. Any routing change needs a new independently held-out set.

[Copilot integration](../../tests/copilot-ui.mjs) and [supplemental traces](../../tests/integrations-ui.mjs) exercise the 18 registered tools with synthetic accounts. A missing result or denied graph read is an expected status where evidence or consent is absent. The populated multi-tool response provided status and timing for all five calls. Evidence checking covers concrete numerical anchors and typed source references. In a separate seeded demo, four local questions produced eight ready tool traces. All eight included at least one evidence reference. Replay and routine returned five each, strategy one, goal two, behavior three, budget one, forecast three and recovery one. This checks reference presence. No independent annotation of every source reference or prose answer was performed.

The approval tests reject foreign access, extra arguments, changed previews, expiration and repeated decisions. Concurrent approval has one winner. Memory off withholds context. Provider fixtures cover invalid output, failure, timeout, cancellation, retry, numerical grounding and an account veto across three endpoints. These use local compatibility mocks. Browser speech callbacks are synthetic. OpenAI, Gemini and physical speech acceptance remain open.
