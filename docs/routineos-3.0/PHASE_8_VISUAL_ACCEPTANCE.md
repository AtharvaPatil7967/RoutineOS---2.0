# Experiment Lab visual acceptance

Actual Chromium workspace captures from an isolated synthetic account. The screenshots omit the fixed app chrome. Trial results are seeded engineering fixtures. The lab uses the approved local [flask illustration](../../public/aurora/experiment.webp).

[Template library](lab/library.png) · [Schedule wizard](lab/creation.png) · [Review calendar](lab/calendar.png)

| Aurora theme | Desktop | Phone | Narrow phone |
|---|---|---|---|
| Midnight Aurora | [1440](lab/midnight-1440.png) | [390](lab/midnight-390.png) | [320](lab/midnight-320.png) |
| Emerald Forest | [1440](lab/forest-1440.png) | [390](lab/forest-390.png) | [320](lab/forest-320.png) |
| Cosmic Violet | [1440](lab/violet-1440.png) | [390](lab/violet-390.png) | [320](lab/violet-320.png) |
| Daylight Studio | [1440](lab/daylight-1440.png) | [390](lab/daylight-390.png) | [320](lab/daylight-320.png) |

## Observations

The [browser suite](../../tests/lab-ui.mjs) exercised creation, review, consent, pause, resume, cancellation, deletion, settings persistence, chart selection, daily evidence and the correction editor. All 12 theme/width combinations passed the document overflow check. The test verifies a selected bar reports its known value and checks for page errors. The wider application matrix is separate.

The first desktop library left the custom card alone on the final row. The revised layout places the nine choices in three columns on wide desktops. The default 16-date calendar now uses eight columns on large screens and four on phones. On narrow screens the selection field can abbreviate a long option. The full trial title, state and dates remain visible in the protocol card.

The results use letters, text summaries and individual named, focusable bar buttons with values in addition to color. Missing readings have a distinct symbol. Progress and evidence transitions use the reduced-motion media query, with no invented count-up values. Automated captures use reduced motion. Visual review covered representative captures. Physical devices, screen-reader testing and formal accessibility certification were outside this run.
