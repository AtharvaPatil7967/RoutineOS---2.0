# Phase 1 visual acceptance

**Pass for local Chromium scope.** These are engineering review results. User sign-off, manual assistive technology and physical-device acceptance are still open. The records in the captures are synthetic.

## Before and after

| View | Phase 0 | Phase 1 |
| --- | --- | --- |
| Daily workspace | [Dashboard](../../scratch/phase0-d1d31863/phase0-ui/light-dashboard.png) | [Daylight Command Center](../../scratch/phase1-ui/center-light-1440.png) · [Midnight](../../scratch/phase1-ui/center-dark-1440.png) |
| Coach | [Assistant](../../scratch/phase0-d1d31863/phase0-ui/dark-assistant.png) | [Copilot](../../scratch/phase1-ui/copilot-dark-1024.png) · [Phone](../../scratch/phase1-ui/copilot-light-390.png) |

The previous dashboard put plans, goals and history in similarly weighted cards. The new opening view pairs the next action with the week's measured hours. The header groups routine entry and focus beneath the date. A separate briefing explains coverage. Missing study days are patterned and recorded zero remains numeric. The Copilot opens with editable suggested questions and identifies local answering mode.

## Review set

- [Light matrix](../../scratch/phase1-ui/light.jpg) · [Dark matrix](../../scratch/phase1-ui/dark.jpg) · [Empty start](../../scratch/phase1-ui/empty.png)
- [Tablet](../../scratch/phase1-ui/center-light-768.png) · [Phone](../../scratch/phase1-ui/center-dark-390.png) · [Smallest width](../../scratch/phase1-ui/center-light-320.png) · [Drawer](../../scratch/phase1-ui/drawer-dark-320.png)
- [Desktop palette](../../scratch/phase1-ui/palette-light-1440.png) · [Narrow palette](../../scratch/phase1-ui/palette-dark-320.png) · [Full gallery comparison](../../scratch/phase1-ui/gallery.jpg)
- [All 15 original pages in both themes](../../scratch/phase1-build/phase1-all/audit.jpg) at 1280 × 900. Existing content styles remain visible inside the new shell.

The responsive run produced 40 core views, six drawers, one empty state and two full galleries. The separate production run produced 30 views. The contact sheets and selected full-size captures were inspected for document overflow, text clipping, incomplete controls, crowded legends and spacing. The review found an ellipsized 320px breadcrumb, a clipped search hint and a partial option at the end of the palette. The breadcrumb now wraps. A shorter hint fits, and the scroll viewport uses whole option heights where CSS rounding is supported. Subsequent captures confirmed the corrections. Focus rings are intentionally visible.

Evidence lives under ignored local scratch directories. It will not travel automatically with a checkout. The [audit](RESPONSIVE_UI_AUDIT.md) describes reproduction and scope.
