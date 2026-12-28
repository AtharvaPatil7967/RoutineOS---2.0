# Phase 7 visual acceptance

[Chromium journey](../../tests/optimization-ui.mjs) opened My Day from the Command Center and exercised the recovery editor, proposal comparison, current version check, approval cancellation, rejection, confirmation, and guarded restore. Captures show the complete optimizer panel in the local production build. The sticky navigation is hidden in the panel captures. All data are synthetic.

| Aurora theme | Desktop | Mobile | Narrow mobile |
| --- | --- | --- | --- |
| Midnight Aurora | [1440 px](optimization/midnight-1440.png) | [390 px](optimization/midnight-390.png) | [320 px](optimization/midnight-320.png) |
| Emerald Forest | [1440 px](optimization/forest-1440.png) | [390 px](optimization/forest-390.png) | [320 px](optimization/forest-320.png) |
| Cosmic Violet | [1440 px](optimization/violet-1440.png) | [390 px](optimization/violet-390.png) | [320 px](optimization/violet-320.png) |
| Daylight Studio | [1440 px](optimization/daylight-1440.png) | [390 px](optimization/daylight-390.png) | [320 px](optimization/daylight-320.png) |

## What the example shows

Two dates each have a 180-minute gross cap and 30 minutes of personal time. Losing 60 minutes on the first day leaves 90 usable minutes there. Priority first places a 90-minute practice task immediately and defers the 45-minute review due that day. Deadline first keeps the review on day one and assigns practice on day two. The 80% execution assumption yields a conditional estimate of 108 minutes on 135 assigned. The two budget bars show 45 and 60 spare minutes.

The desktop uses two columns and the mobile controls stack. Fixed and protected amounts have numeric text alongside the color bars. The highlighted strategy has an aria-pressed state. Recovery has an amber heading, validated plans have a text status and teal accent, and the action button uses violet. The horizontal overflow check passed on all twelve viewports. Adjusted Horizon sizing after the first visual pass. The browser verified reduced motion in every theme and normal entrance animation with motion enabled. No fake solver percentages were shown. Physical devices and a formal assistive-technology audit were not tested.
