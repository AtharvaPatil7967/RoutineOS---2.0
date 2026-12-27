# Phase 4 visual acceptance

All captures show isolated synthetic accounts. The 30-date test data deliberately creates a weekday contrast. The separate seed button generates different observations. None of the examples describes the owner of this laptop.

| Aurora theme | Full page | Laptop | Tablet | Phone | Narrow | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| Midnight Aurora | [1440px](twin/midnight-1440.png) | [1024px](twin/midnight-1024.png) | [768px](twin/midnight-768.png) | [390px](twin/midnight-390.png) | [320px](twin/midnight-320.png) | [Drawer](twin/evidence-midnight.png) |
| Emerald Forest | [1440px](twin/forest-1440.png) | [1024px](twin/forest-1024.png) | [768px](twin/forest-768.png) | [390px](twin/forest-390.png) | [320px](twin/forest-320.png) | [Drawer](twin/evidence-forest.png) |
| Cosmic Violet | [1440px](twin/violet-1440.png) | [1024px](twin/violet-1024.png) | [768px](twin/violet-768.png) | [390px](twin/violet-390.png) | [320px](twin/violet-320.png) | [Drawer](twin/evidence-violet.png) |
| Daylight Studio | [1440px](twin/daylight-1440.png) | [1024px](twin/daylight-1024.png) | [768px](twin/daylight-768.png) | [390px](twin/daylight-390.png) | [320px](twin/daylight-320.png) | [Drawer](twin/evidence-daylight.png) |

## What was checked

The [browser exercise](../../tests/twin-ui.mjs) changes persisted appearance, navigates to the live workspace and verifies the chart, image decoding, reduced motion and viewport width. It switches to weekdays, requests recovery, expands the weekday comparison, opens supporting evidence, closes with Escape and checks all five relationships. The 90-day range, motion-enabled completion and manual refresh are also exercised. Stopping the worker produces the unavailable view while authenticated routine reads remain available.

The hero reuses [original Aurora artwork](VISUAL_ASSET_REGISTRY.md). An explicit image box, bounded chart height and loading area reserve space. The chart shows recorded minutes and the trailing mean separately. Weekday bars include measured counts and the daily chart has a text alternative. The supporting drawer exposes the selected result's period, method, limitations, version and dated sources. The page uses existing motion tokens and removes its entry effects with reduced motion.

The 24 links above preserve a populated viewport and evidence checks. Only the desktop capture includes the entire page. These checks do not cover all browser engines, physical devices or screen readers. Prior Settings and Timeline loading shifts remain outside this change.

## Separate development preview

A fresh synthetic account showed the [empty state](twin/empty.png). After generating a month through the demo endpoint, the Command Center link opened /digital-twin. The resulting [desktop profile](twin/demo-1440.png) and [mobile profile](twin/demo-390.png) use the generator's own results. A buffered PerformanceObserver for layout-shift reported no entries without recent input during the empty desktop load or populated 1440px and 390px loads. These are three local observations through chart settling. They do not predict field CLS. Full-page mobile captures include the fixed navigation at the initial viewport edge.
