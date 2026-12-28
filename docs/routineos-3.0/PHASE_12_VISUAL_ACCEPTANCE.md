# Phase 12 · Visual acceptance

[Chromium harness](../../tests/copilot-ui.mjs) using the production build, a local synthetic account and reduced motion. The workflow enters the actual assistant route, saves a verified forecast, changes themes through Settings, reopens the conversation and expands evidence. It checks for browser errors and horizontal overflow. Captures are feature-panel screenshots with sticky shell controls hidden for capture. Broader tests include the surrounding application.

| Aurora theme | Desktop | Mobile | Narrow |
|---|---|---|---|
| Midnight Aurora | [1440 px](copilot/midnight-1440.png) | [390 px](copilot/midnight-390.png) | [320 px](copilot/midnight-320.png) |
| Emerald Forest | [1440 px](copilot/forest-1440.png) | [390 px](copilot/forest-390.png) | [320 px](copilot/forest-320.png) |
| Cosmic Violet | [1440 px](copilot/violet-1440.png) | [390 px](copilot/violet-390.png) | [320 px](copilot/violet-320.png) |
| Daylight Studio | [1440 px](copilot/daylight-1440.png) | [390 px](copilot/daylight-390.png) | [320 px](copilot/daylight-320.png) |

## Workflow captures

- [Welcome and starter questions](copilot/welcome.png)
- [Edited synthetic transcript](copilot/transcript.png)
- [Uncommitted activity draft](copilot/draft.png)
- [Recovery with five evidence cards](copilot/recovery.png)
- [Learning budget preview](copilot/learning.png)
- [Opt-in reminders and quiet hours](copilot/reminders.png)

The 12 theme-width combinations and six supplemental images are separate from the broad page regression. The final layout keeps action icons beside links, groups values with units and scales daily forecast bars independently of the weekly total. The transcript remains editable when emptied. All captures use synthetic content. Hardware microphone, speech accuracy, speaker playback and a full independent accessibility audit were outside this run.
