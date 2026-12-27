# Agentic AI evaluation · local synthetic accounts

## Final run

| Gate | Passed | Failed | Skipped |
|---|---:|---:|---:|
| Application suite | 136 | 0 | 0 |
| Python unittest | 84 | 0 | 0 |
| Broad responsive matrix | 220 | 0 | 0 reported |
| Memory UI | 12 | 0 | 0 reported |
| Learning Studio UI | 12 | 0 | 0 reported |
| Life Intelligence UI | 32 | 0 | 0 reported |
| Copilot UI | 12 | 0 | 0 reported |

The application aggregate comprises 83 Node tests, 23 study-input checks and 30 duration checks. Thirteen Node cases were added, including one timing loop. The browser rows are distinct checks inside a single integration run. Screenshot count and repeated verification runs do not increase these totals.

Lint, TypeScript, production build and the full PostgreSQL integration run exited successfully. The Python run took 27.684 seconds. All earlier intelligence modules were enabled together. The isolated migration rehearsal verified rollback and reapplication of the three new columns, preservation of legacy fields and local denial of direct access to 21 tables for the three simulated Data API roles.

## Dataset and independent expectations

[Routing and contract cases](../../tests/copilot.test.ts) and [authenticated workflows](../../tests/copilot-ui.mjs) are executable fixtures. The following outcomes are deterministic in scope.

| Input | Expected result |
|---|---|
| Twelve single-tool questions | Exact allowlisted tool IDs. No arbitrary command, URL or owner argument |
| Weekly recovery question | Goal, behavior, budget, forecast and recovery, once each |
| Weekly study goal of 15 hours | 900 minutes in the verified goal card |
| Study for 90 minutes yesterday | No routine before confirmation, one row after approval, 90 minutes on replay, today's missing value stays absent |
| Two simultaneous approvals | One success and one conflict. Replayed, wrong-user, wrong-ID, edited, expired or unconfirmed approvals fail |
| Prior result and date change | Leap-day shift and dated replay bind to the prior tool, with goal metric substitution on a follow-up |
| Hypothetical 60-minute addition | Simulation response marked hypothetical. No direct schedule write |
| One movable task and 30 minutes lost | Phase 7 checks a tentative alternative. No pending database proposal is created by the preview |
| Empty learning or decision history | Missing findings stay unavailable. Verified queue size may be zero |
| Private text in journal and routine | No private instruction copied into unrelated output. A different account sees none of the originating decisions |
| Default permissions | Memory tool denied. No reminder until opt-in. Duplicate suppressed. Feedback and preference isolation verified |
| Voice fixture | No automatic start. Correct ten minutes to twenty. A recognition error leaves typed input available. Approval stores twenty. Rejecting a later task leaves the plan empty |
| Malformed or unapproved function, fabricated number, timeout or cancellation | No arbitrary operation, no invented measurement, no completed partial reply. Local fallback and retry remain available |

The evaluation measures software behavior on selected fixtures. It does not estimate intent accuracy on real conversations, provider reliability, recognition accuracy or behavioral improvement.

## Defects found during execution

The Windows test cluster default encoding rejected a multi-tool receipt with Unicode characters. Newly initialized test and preview databases now request UTF-8. A forecast fixture wrote local clock values into UTC-keyed fields, making observations look future-dated. Fixture rows now use their own UTC observation dates. The empty-journal assertion was corrected to expect abstention instead of a numeric result. Transcript editing is located through its accessible textbox role. An earlier broad signup journey timed out when the dedicated accounts competed for registration slots. The harness now seeds both synthetic accounts directly in the disposable test database, signs them in normally and asserts the real signup response before checking the dashboard. The application rate limits are unchanged. These failures occurred in preliminary runs.

## Reproduction

Use a clean copy with installed dependencies, no dotenv files and no hosted credentials. Set ROUTINEOS_PYTHON to the local Python environment. For the application checks use npm run test, npm run typecheck, npm run lint and npm run build. Run Python unittest discovery under intelligence-service/tests. For npm run test:integration enable ROUTINEOS_PHASE3, ROUTINEOS_TWIN, ROUTINEOS_FORECAST, ROUTINEOS_SIMULATION, ROUTINEOS_OPTIMIZATION, ROUTINEOS_LAB, ROUTINEOS_MEMORY, ROUTINEOS_LEARNING, ROUTINEOS_LIFE, ROUTINEOS_COPILOT and ROUTINEOS_PHASE2_UI with value 1.

Unexecuted by design were live provider calls or billing, actual microphone capture, speaker playback, private historical validation, hosted database checks and deployment. The fixtures cover provider and browser mechanics only.
