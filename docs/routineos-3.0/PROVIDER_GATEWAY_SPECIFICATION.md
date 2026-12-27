# Provider gateway

The existing OpenAI Chat Completions adapter and Gemini compatibility endpoint remain in [provider.ts](../../src/lib/coach/provider.ts). No new provider-specific tool, structured output format or speech adapter was introduced. Live models and compatibility are unverified.

External access requires AI_EXTERNAL_ENABLED set to 1, a supported provider with its server-side key, a configured AI_MODEL and explicit request consent. The assistant UI consent starts unchecked and resets on conversation switch or voice insertion. Draft and planner endpoints require the same explicit external flag. Without it, those endpoints use their local paths. The controls do not probe a provider on page load. A configured indicator means configuration exists.

The chat provider selects dates and then streams known fact names. The server parses the strict period and renders selected facts itself. No direct database or write capability exists in the model interface. Maximum two model choices per stage, including an optional configured fallback after selected status errors. Each stage shares a 25-second deadline, 12,000 serialized input characters and an output-token ceiling of 1,400 per call. Structured responses are bounded to 32,768 decoded characters. Streaming is bounded to 131,072, with a smaller selection buffer. Abort signals reach fetch. No mutation is retried. Reported total token counts accumulate in process memory when supplied. There is no price inference or assumed bill.

The user can retry or select the local coach when an external answer fails. The local fixtures exercise the original structured and streaming protocol. See [live gate](LIVE_PROVIDER_ACCEPTANCE.md).
