# Live acceptance register

No live verification was performed for any row. Each needs explicit authorization for the named environment, account and data. A provider test additionally requires a maximum request count and spend ceiling.

|Integration|Implementation and local evidence|Required access|Live gate|
|---|---|---|---|
|OpenAI|Gateway and synthetic compatible protocol, errors and cancellation|Server key, verified model, operator budget and request consent|BLOCKED|
|Gemini|Adapter configuration and shared validation. No live provider-specific evidence|Server key, model compatibility check, budget and consent|BLOCKED|
|Physical recognition|Browser speech interface, mocked callbacks|Compatible browser, microphone, user permission, review vendor processing|UNVERIFIED|
|Speech playback|Optional device speech output, controls only|Explicit gesture, supported voice and output device|UNVERIFIED|
|Google Calendar|File exchange only|Future OAuth client, minimal scopes and explicit grant|UNSUPPORTED|
|Outlook calendar|File exchange only|Future Microsoft application and scoped consent|UNSUPPORTED|
|External notifications|Local fixture only|Separate push/email infrastructure, subscriptions and revocation|UNSUPPORTED|
|Physical PWA installation|Manifest, icons, browser worker and offline fallback passed|Physical device and explicit install|NOT VERIFIED|
|Screen reader|Keyboard and focus checks only|Assistive technology and manual review|NOT VERIFIED|
|Hosted PostgreSQL|23 local tables, local grant denials and restore|Approved staging roles, protected backup, effective permission audit|CRITICAL BLOCKER|
|Hosted Next.js|Production build and loopback smoke|Release approval, secrets and staging domain|BLOCKED|
|Hosted Python|Private token and loopback tests|Private network, rotated service credentials and resource controls|BLOCKED|

RC1 used deterministic local tools and mocked protocol calls only. Require explicit provider, model, cost and request limits, test credentials, minimized synthetic payloads and redacted evidence before any live test. See [security gates](PRODUCTION_SECURITY_RELEASE_GATE.md).
