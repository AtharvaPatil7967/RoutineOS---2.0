# Phase 11 visual acceptance

The [Chromium flow](../../tests/life-ui.mjs) uses an isolated synthetic account and reduced motion. It enters the Timeline by keyboard, pages through results, compares dates, creates and confirms a decision, saves and opens a monthly review and switches each theme through Settings. It checks rendered content, open dialogs, page errors and horizontal overflow. Captures show the feature panel with sticky shell controls hidden during capture. The full application shell is exercised separately in the responsive regression.

## Captured panels

Each link opens an actual PNG. Widths are CSS pixels. The 32 captures below are supplemented by overflow checks at 320 px for each theme and view. The 320 px checks are not counted again as captured views.

| Aurora theme | Width | Timeline | Replay | Journal | Weekly strategy review |
|---|---:|---|---|---|---|
| Midnight Aurora | 1440 | [timeline](life/midnight-timeline-1440.png) | [replay](life/midnight-replay-1440.png) | [journal](life/midnight-journal-1440.png) | [review](life/midnight-review-1440.png) |
| Midnight Aurora | 390 | [timeline](life/midnight-timeline-390.png) | [replay](life/midnight-replay-390.png) | [journal](life/midnight-journal-390.png) | [review](life/midnight-review-390.png) |
| Emerald Forest | 1440 | [timeline](life/forest-timeline-1440.png) | [replay](life/forest-replay-1440.png) | [journal](life/forest-journal-1440.png) | [review](life/forest-review-1440.png) |
| Emerald Forest | 390 | [timeline](life/forest-timeline-390.png) | [replay](life/forest-replay-390.png) | [journal](life/forest-journal-390.png) | [review](life/forest-review-390.png) |
| Cosmic Violet | 1440 | [timeline](life/violet-timeline-1440.png) | [replay](life/violet-replay-1440.png) | [journal](life/violet-journal-1440.png) | [review](life/violet-review-1440.png) |
| Cosmic Violet | 390 | [timeline](life/violet-timeline-390.png) | [replay](life/violet-replay-390.png) | [journal](life/violet-journal-390.png) | [review](life/violet-review-390.png) |
| Daylight Studio | 1440 | [timeline](life/daylight-timeline-1440.png) | [replay](life/daylight-replay-1440.png) | [journal](life/daylight-journal-1440.png) | [review](life/daylight-review-1440.png) |
| Daylight Studio | 390 | [timeline](life/daylight-timeline-390.png) | [replay](life/daylight-replay-390.png) | [journal](life/daylight-journal-390.png) | [review](life/daylight-review-390.png) |

Additional workflow captures include [comparison](life/comparison.png), [decision editor](life/writer.png) and [saved review](life/archive.png).

## Findings

Inspection caught the calendar day dialog opening over a Replay deep link. Life views now bypass that dialog and the browser check rejects an open dialog on entry. Reinspection showed an unobstructed Replay with separate timed and date-only sections, and a single-column layout on mobile. The desktop Timeline presents filters alongside the stream. Automated checks passed across the four themes. Keyboard entry and responsive checks give partial accessibility coverage. A full screen-reader and independent contrast audit remain outside these checks.
