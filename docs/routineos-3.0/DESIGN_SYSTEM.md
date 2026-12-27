# RoutineOS Aurora · Personal Intelligence System

Use the [four Aurora palettes](AURORA_DESIGN_SYSTEM.md), [motion rules](MOTION_GUIDELINES.md) and [illustration registry](VISUAL_ASSET_REGISTRY.md). The Command Center keeps name, date and actions in HTML over an abstract light ribbon. The Copilot card opens the existing weekly question. Schedule and habit interactions use stored data. All 15 screens share the same controls and responsive navigation.

## Token contract

[Base tokens](../../src/app/intelligence.css) and [workspace adapters](../../src/app/workspaces.css) load before [Aurora](../../src/app/aurora.css). Use the resolved `--os-*` variables. Keep workspace accents local so the mode and palette remain consistent across navigation.

Use border for separation, control for boundaries that identify inputs and focus for the 3px outline. Derived hover and tint mix ink or primary into the surface. Band mixes intelligence color with transparency. The stronger daylight primary and warning preserve readability on subtle backgrounds. Pair error and status colors with text.

- Use local Inter when available, then Segoe UI and system fallbacks. Sizes xs/sm/md/lg are 12/14/16/18px. Title scales between 26 and 36px. Use a single h1 and h2 section labels. Keep small text for metadata.
- Space in 4px steps with tokens 1–6 and 8. Fluid gap is 14–18px and pad is 16–23px. Control radius is 13px and card radius is 21px. Use the theme shadow for overlays. Layer header, bottom navigation and toasts at 30, 35 and 48. Modal dialogs use the browser top layer.
- CSS media queries are the breakpoint definitions. At 1150px narrow the 250px rail to 228px. At 960px use the drawer, bottom navigation, 60px bar and safe-area clearance. At 740px stack the split layout. At 510px simplify the toolbar and reduce panel padding. At 360px wrap the breadcrumb and remove decorative action icons. Compact desktop rail is 75px. Keep tables locally scrollable.
- The profile menu and commands save Light, Dark or System using the existing settings field. The header icon flips the resolved choice. Before hydration use the device cache on private routes and fall back to the media query. Wait for owner settings before showing private content. System follows subsequent device changes. Storage failure must leave server preferences usable.

## Motion and visualization

Fast feedback takes 165ms and larger transitions use 260ms. Easing is cubic-bezier(0.2, 0.75, 0.25, 1). Use entry opacity and short translations for navigation, tabs and modal content, a slide for the drawer, a width transition for desktop collapse, a scale for progress and bars, and a restrained loading pulse. Keep theme transitions brief. Disable decorative transitions and animations for reduced motion. Recharts series animation stays off to avoid replaying the plot on resize.

| Meaning | Encoding and alternative |
| --- | --- |
| Observed | Solid primary line, circle and values in a table. Weekly activity has numeric labels and a focusable point for each day. |
| Target | Dotted warning line with squares. |
| Estimate | Long dashes with triangles, shaded interval and numeric bounds when supplied. State method and unit. |
| Missing | A gap, hatched daily slot or explicit missing text. Preserve recorded zero. |
| Previous period | Short dashes and diamonds. State the comparison window. |
| Variant / outcome | Dash-dot squares / solid diamonds and explicit labels. |
| Positive / negative change | State direction and signed difference with units. Use success or error only when direction is known to be beneficial or adverse. |

Do not interpolate missing observations. Provide an accessible figure name, wrapping legend and equivalent data table. Only the development gallery includes fictional forecasts. See the [registry](COMPONENT_REGISTRY.md) and [measured checks](RESPONSIVE_UI_AUDIT.md).
