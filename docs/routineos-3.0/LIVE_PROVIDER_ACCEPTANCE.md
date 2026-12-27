# Live provider acceptance · BLOCKED

There was no separate authorization for an external request or spend. No provider credentials were inspected or tested. The current change preserves existing adapter protocols. Repeatable local fixtures are not live acceptance.

## Separate supervised workflow

1. Obtain explicit authorization naming provider, model, maximum requests and cost. Verify the exact identifier, current support for the existing compatibility contract, token limits and pricing against official provider documentation on the test date. Stop if any requirement is uncertain.
2. Use a disposable synthetic account and isolated database. Keep hosted credentials and personal data out of the environment. Configure one provider, one verified model, a restricted test key and server enablement. Leave fallback unset. Require consent at the UI. Verify a hard provider-side budget and precompute the worst case. Use the lower of the approved limit and a one-turn budget. If it cannot be enforced, stop.
3. Confirm a no-consent request stays local. With consent, send one short synthetic study question. At most two external requests are allowed, one date selection and one identifier stream. Stop on failure. Never retry automatically. Use no voice or external audio.
4. Compare the answer with the fixture's known measurements. Verify output filtering, persistence, redaction and provider accounting. Record model, date, request count, elapsed time, token counts and actual billed cost separately. Disable access, revoke the test key and remove the synthetic session.

This document authorizes no network request.
