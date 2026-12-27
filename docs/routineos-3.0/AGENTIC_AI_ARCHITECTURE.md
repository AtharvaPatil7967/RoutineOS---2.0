# Agentic AI architecture · local implementation

The authenticated [assistant route](../../src/app/api/assistant/route.ts) resolves a bounded plan. The [tool registry](VERIFIED_TOOL_REGISTRY.md) projects existing services into typed cards. An owner-scoped conversation stores the verified answer and a small receipt. The UI displays the source, observation period and execution summary. The [control route](../../src/app/api/copilot/route.ts) handles direct user decisions separately.

```mermaid
flowchart LR
  Q[Question or corrected transcript] --> A[Session and request limits]
  A --> P[Deterministic router]
  P --> T[Typed local tools]
  P --> C[Existing fact coach]
  C --> F[Local or consented fact selection]
  F --> V[Validated rendering]
  T --> V
  V --> H[Owner conversation]
  H --> U[Review draft]
  U --> D[Explicit decision]
  D --> X[Recheck and commit]
```

Next.js keeps authority over sessions, writes, permissions, evidence, sequencing and presentation. Existing computation goes through the private Python adapter. There are no new provider-specific tools or speech endpoints. No external model controls tool routing or approvals. Existing user workspaces retain their own approval mechanisms.

See [orchestration](AGENT_ORCHESTRATION_FRAMEWORK.md), [context](CONVERSATION_CONTEXT_FRAMEWORK.md), [evidence](EVIDENCE_GROUNDING_FRAMEWORK.md), [provider](PROVIDER_GATEWAY_SPECIFICATION.md), [approval](AI_ACTION_APPROVAL_FRAMEWORK.md), [safety](AI_SECURITY_AND_PROMPT_INJECTION.md), [voice](VOICE_INTELLIGENCE_ARCHITECTURE.md) and [reminders](CONTEXT_AWARE_INTERVENTIONS.md).
