# Phase 5 visual acceptance

The [browser checks](../../tests/forecast-ui.mjs) exercise a generated study series and separate empty owner in a disposable local database. These are captures of the actual Study outlook panel within Intelligence Hub. The 300-date fixture can overlap records already in the synthetic test suite. The card reports the actual resulting observation count. A fresh demo generated all at once will show fewer eligible historical comparisons.

| Theme | Desktop | Mobile | Narrow |
| --- | --- | --- | --- |
| Midnight Aurora | [1440px](forecast/midnight-1440.png) | [390px](forecast/midnight-390.png) | [320px](forecast/midnight-320.png) |
| Emerald Forest | [1440px](forecast/forest-1440.png) | [390px](forecast/forest-390.png) | [320px](forecast/forest-320.png) |
| Cosmic Violet | [1440px](forecast/violet-1440.png) | [390px](forecast/violet-390.png) | [320px](forecast/violet-320.png) |
| Daylight Studio | [1440px](forecast/daylight-1440.png) | [390px](forecast/daylight-390.png) | [320px](forecast/daylight-320.png) |

[Freshly generated 30-day demo](forecast/seed.png) · [Empty workspace](forecast/empty.png) · [Research status and model evidence](forecast/research.png)

The desktop and mobile series show day two with uncertainty expanded. The chart and forecast card use a shared selected date. Teal points are measured values. The dashed line on prior dates is a retrospective one-day replay. Violet future points are baseline estimates and vertical bars indicate historically assessed ranges. Missing entries break the line. Amber marks rule explanations.

The test verifies the Command Center action, navigation, explicit synthetic evaluation, saving, research isolation and correction handling. It checks the day two chart selection, 14-to-28-day change, width after responsive layout, reduced motion and animation when permitted. Full-height panel captures suppress fixed navigation chrome to avoid covering content in stitched mobile screenshots. Offline behavior is tested separately. No claim of physical-device or cross-engine coverage.

The separate preview capture used the demo login and seed endpoints with the actual development worker. It shows recorded progress, a conditional pace assessment, the plan fraction, a 30-minute synthetic planning gap and why a range is unavailable. The other captures used the isolated integration fixture. A second capture pass suppressed the sticky header that overlapped content in the full-height research screenshot.
