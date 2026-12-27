# Phase 13 handoff · awaiting separate authorization

Read [Phase 12 execution](PHASE_12_EXECUTION_REPORT.md), the [architecture](AGENTIC_AI_ARCHITECTURE.md), [tool inventory](VERIFIED_TOOL_REGISTRY.md), [approval contract](AI_ACTION_APPROVAL_FRAMEWORK.md), [security boundary](AI_SECURITY_AND_PROMPT_INJECTION.md) and [intervention delivery rules](CONTEXT_AWARE_INTERVENTIONS.md). Recheck Git status, repository instructions and the installed Next.js guides before editing. Preserve outstanding user changes.

The application now uses the 3.7 additive local upgrade after 3.6. Fresh isolated clusters require UTF-8. Use a clean scratch copy, a generated Prisma client, loopback PostgreSQL and the private Python service. Keep optional external provider configuration off. Use the [regression flags](AGENTIC_AI_EVALUATION_REPORT.md) including ROUTINEOS_COPILOT.

## Boundaries to retain

- Browser navigation may prefill a question. It must never automatically initiate a model request or microphone session.
- Local tools are read, calculation or preview capabilities. A separate owner-bound confirmed request is required for short changes. Existing domains authorize complex changes.
- Memory collection and planning use remain independent and off by default. In-app reminders use an additional opt-in. This does not authorize push, third-party data sharing or external notifications.
- The browser speech service may transmit audio externally. The test harness uses synthetic transcript callbacks only.
- Existing chat receipts retain historical values. Consider tighter redaction or shorter retention if future device integration adds sensitive data.
- Live model acceptance, real-world usefulness, multi-user load, device speech accuracy and hosted permissions remain separate unverified gates.

The next step is a newly authorized Phase 13 preflight. No deployment or Phase 13 implementation is part of this handoff.
