# Phase 2.1 visual acceptance

## Compare the same workspace

The images below are real Chrome captures of a synthetic account created by the isolated tests. The populated account includes 90 daily records, two goals, two saved plans and seven days of habit history with checked and missing days. The welcome view of a new demo account will initially be empty.

| View | Before | After |
| --- | --- | --- |
| Command Center at 1440px | [Phase 3](aurora/before-dark-dashboard-1440.png) | [Midnight Aurora](aurora/after-dark-dashboard-1440.png) |
| Command Center at 390px | [Phase 3](aurora/before-dark-dashboard-390.png) | [Midnight Aurora](aurora/after-dark-dashboard-390.png) |
| Sign in at 1440px | [Phase 3](aurora/before-dark-login-1440.png) | [Aurora](aurora/after-dark-login-1440.png) |

See the [complete dashboard](aurora/full-dark-dashboard-1440.png), [Emerald Forest](aurora/after-forest-dashboard-1440.png), [Cosmic Violet](aurora/after-violet-dashboard-1440.png) and [Daylight Studio](aurora/after-light-dashboard-1440.png). The local comparison viewer at `scratch/aurora-comparison.html` lets you switch screen, theme and viewport. It reads the ignored local capture folders under scratch, so keep them alongside that file. This document and its linked subset of screenshots remain available separately.

## Coverage

The [browser matrix](../../tests/phase2-ui.mjs) covers landing, login, registration, dashboard, planner, daily log, habits, focus, goals, calendar, analytics, assistant, weekly analysis, monthly review and settings. Each route was visited in each of the four palettes at 1440, 1024, 768, 390 and 320 CSS pixels. Fifteen additional captures represent the twelve empty workspaces, sparse analytics and two plan states. The [recorded measurements](aurora/results.json) include screen names, viewport checks, exceptions, contrast samples, chart widths, loading measurements and layout shifts.

The [Aurora checks](../../tests/aurora-ui.mjs) use palette buttons and reloads, both OS color schemes, keyboard focus, Enter, date selection, cycling goals, visible chart details, the motion media query, image decoding and button bounds. The independent Phase 1 gallery exercises the shortcut, palette, focus return, navigation drawer, entry, keyboard confirmation, chart table, state tabs and 44px header, bottom and welcome controls. Habit links and daily chart columns use at least 24px width and 44px height on the tested viewports. Calendar and data table details remain horizontally scrollable inside their containers where needed.

### Inspection notes

- The abstract backdrop keeps the name, date and main actions grouped. The Copilot image is separate from the interactive link.
- Thursday's recorded zero sits on the baseline, while Sunday has a dash and no plotted point in the captured week. The graph does not bridge missing observations.
- The date strip wraps into two rows at phone widths. The habit legend distinguishes a missed check from an unrecorded day. Navigation and the bottom edge were checked at narrow sizes.
- The timer and goals retain their numerical values. The activity timeline uses symbols alongside color. Settings exposes all four palette names and a separate System choice.
- Contact sheets were reviewed across all 15 screens, with additional inspection of dashboard, login, small empty states and corrected layouts. Browser checks covered every matrix cell. This was a local Chromium review. Real-device Safari, hardware screen readers and an external accessibility certification remain untested.

## Final run

**Passed locally.** All 315 named captures completed with zero recorded page errors and zero width, heading or brand-wrap defects. Eight supplemental full-page dashboard images were also captured. The full-page mobile images flatten a fixed navigation bar into the scroll area. Use the viewport images for phone layout review.

| Palette | Minimum sampled contrast | Dashboard ready | Analytics ready |
| --- | ---: | ---: | ---: |
| Midnight Aurora | 7.56 to 1 | 395 ms | 430 ms |
| Emerald Forest | 6.94 to 1 | 461 ms | 404 ms |
| Cosmic Violet | 6.84 to 1 | 417 ms | 395 ms |
| Daylight Studio | 4.91 to 1 | 457 ms | 485 ms |

The ratios are the minimum of normal and muted ink against base, surface and subtle, plus foreground on primary. They describe a token sample. Individual pixels over gradients, all third-party components and every hover state were outside this automated contrast check. All observed Aurora image loads decoded successfully.

The table uses one 1440px local navigation per route and theme through chart visibility, two animation frames and the asset checks. The dashboard plot width was approximately 639px and Analytics was 1067px. The independent action timers recorded 173ms for initial landing, 366ms for the dashboard, 346ms for Analytics, 277ms for Timeline and 83ms for a mode switch. These local browser measurements include application and test overhead. They do not predict hosted performance or isolate GPU frame time.

The layout observer recorded no movement before the dashboard, analytics, planner or assistant desktop captures in any palette. Small shifts remained in Settings (0.00131) and Timeline (under 0.00001 in two palettes), down from a maximum of approximately 0.08 in the initial pass. These are sums of unexpected layout-shift entries before capture, excluding recent input. The smaller viewport checks reuse the same document and cannot establish independent cold-load scores.

The final production build took 51.1 seconds, type checking 11.5 seconds, package tests 8.0 seconds, lint 22.0 seconds and isolated integration 175.4 seconds. Build times varied with system load. See the [execution report](PHASE_2_1_EXECUTION_REPORT.md) for the fixture boundaries and regression breakdown.
