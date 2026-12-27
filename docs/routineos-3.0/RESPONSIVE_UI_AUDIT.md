# Phase 1 responsive and accessibility audit

## Coverage

[Browser test](../../tests/phase1-ui.mjs) used local Chromium, a separate loopback development app, a fresh synthetic demo owner, India time zone and an emulated light or dark preference. The app first showed an empty workspace. The test then created an example week, goal and habit. No personal history was loaded.

| Viewport in CSS pixels | Daylight | Midnight | Layout checked |
| --- | --- | --- | --- |
| 320 × 844 | Pass | Pass | Narrow stacked cards, two-line context, compact actions, drawer and five bottom actions |
| 390 × 844 | Pass | Pass | Single column, editable Copilot draft and scrolling palette |
| 768 × 844 | Pass | Pass | Two-column split, drawer and bottom navigation |
| 1024 × 960 | Pass | Pass | Narrow rail, priorities, weekly plot and controls |
| 1440 × 960 | Pass | Pass | Full rail, global search, keyboard hint, landscape, grid and gallery |

All ten cases exercised Command Center, palette, Copilot and gallery. Six included the mobile drawer. The test checked document width at each capture, one Command Center h1, visible focus on keyboard return to search, chart presence and the missing-data table, a focused search field, query preservation, dialog dismissal and focus return, and feedback tabs. Header buttons, bottom links/buttons and Command Center action buttons measured at least 44 × 44 CSS pixels where visible. On small screens the end of main scrolled above the fixed navigation. Safe-area variables and extra scroll padding are present. Desktop emulation cannot validate a phone notch or the software keyboard.

The same journey verified sidebar persistence, child disclosure, the command shortcut with Control and Meta, arrow selection, empty search, Escape, Enter navigation to Focus, the activity editor, system appearance after reload and changes in emulated media. Normal motion exposed the expected workspace entry animation. Reduced motion removed it across the matrix. The production integration suite separately exercised skip-to-content, dialogs, theme persistence and synthetic mobile journeys at 320 and 390px.

## Contrast

[Automated tests](../../tests/navigation.test.ts) compute relative luminance from the actual CSS tokens. Each mode checks eight foregrounds on three solid surfaces plus the filled primary action, then focus and control colors on the same three surfaces.

| Minimum ratio | Daylight | Midnight | Threshold |
| --- | --- | --- | --- |
| Text | 5.14 to 1 | 7.61 to 1 | 4.5 to 1 |
| Focus and control boundaries | 3.25 to 1 | 3.95 to 1 | 3 to 1 |

These measurements cover the selected solid pairs. Image-backed text, transient states, older screen-specific colors and every combination of system settings were outside this numeric test. The desktop and phone captures were also visually reviewed. This is a targeted audit. No full conformance certification, screen-reader session, device-lab run, Safari or Firefox run occurred.

## Reproduction and evidence

In a source copy without account environment files, use the existing isolated development script with a new scratch workspace. Confirm loopback PostgreSQL and no provider keys. Set `ROUTINEOS_UI_PREVIEW` to its exact local HTTP origin on 127.0.0.1 and run `node tests/phase1-ui.mjs` from the project root. The script creates demo data and writes [49 PNGs and the captured run log](../../scratch/phase1-ui/results.log) under `scratch/phase1-ui`. The log is redirected by the local verification command. Cold compilation can take longer than a minute.

For the production route matrix, build the isolated copy and set `ROUTINEOS_UI_AUDIT_DIR=phase1-all` before running `npm run test:integration`. The script creates its own disposable database. [Route index](../../scratch/phase1-build/phase1-all/index.json) · [Visual assessment](PHASE_1_VISUAL_ACCEPTANCE.md).
