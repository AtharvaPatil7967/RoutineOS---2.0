# Simulation Studio visual acceptance

The [browser test](../../tests/simulation-ui.mjs) runs a synthetic study comparison through the authenticated production build. Captures show the full Studio workspace with fixed navigation hidden for the capture. Viewport widths are in CSS pixels. The page is scrollable. These images contain synthetic values only.

| Aurora theme | Desktop | Mobile | Narrow mobile |
| --- | --- | --- | --- |
| Midnight Aurora | [1440 px](simulation/midnight-1440.png) | [390 px](simulation/midnight-390.png) | [320 px](simulation/midnight-320.png) |
| Emerald Forest | [1440 px](simulation/forest-1440.png) | [390 px](simulation/forest-390.png) | [320 px](simulation/forest-320.png) |
| Cosmic Violet | [1440 px](simulation/violet-1440.png) | [390 px](simulation/violet-390.png) | [320 px](simulation/violet-320.png) |
| Daylight Studio | [1440 px](simulation/daylight-1440.png) | [390 px](simulation/daylight-390.png) | [320 px](simulation/daylight-320.png) |

## Observations

The Command Center link opened the Studio. The builder, comparison, budget legend, trajectory, disruption, distribution and saved library were present. All twelve layouts passed a document-width check. The desktop workspace uses two columns. Narrow layouts stack cards, controls and legend entries. The project’s existing simulation.webp artwork was reused. No additional media was fetched.

The browser exercised run, save, edit, update, inspect, delete, two-scenario comparison, bounded sampling and an over-budget case that suppresses sampling. It verified reduced-motion styling and the normal output entrance animation, and checked the service-unavailable message after stopping the worker. Daily summaries and numeric labels accompany the charts. Mobile verification used Chromium emulation. Formal accessibility certification and testing on physical devices remain outside these checks.
