# RoutineOS Aurora · Personal Intelligence System

Use [Aurora tokens and components](../../src/app/aurora.css) after the existing layout and workspace rules. Each workspace inherits the same type, controls, visible focus, spacing and hierarchy. A cool accent marks activity and focus, amber marks goals and weekly review, and violet marks analysis and conversation. Keep the background glow static. Reserve the translucent header for larger screens.

| Palette | Canvas | Surface | Primary | Secondary or accent |
| --- | --- | --- | --- | --- |
| Midnight Aurora | #090d14 | #14232c | #52e5c5 | #49a7ff and #b08aff |
| Emerald Forest | #071c16 | #10372b | #36ef9c | #00bfa5 and #ff9945 |
| Cosmic Violet | #100d20 | #241b3e | #a78bfa | #6366f1 and #f472b6 |
| Daylight Studio | #f4f3ef | #ffffff | #087f70 | #4f46c8 and #e7a54b |

Use #066e62 for small Daylight links and #d5c3ff on selected Cosmic surfaces. Keep dark ink on bright dark-mode controls. Color supports words, shapes and symbols. The chart spectrum follows position across the week and carries no performance ranking.

## Persistence

Settings saves Light, Dark or System through the existing authenticated settings route. A palette choice first saves its corresponding mode. The last dark palette uses the browser-local key `routineos-palette`, shared by users of that browser profile. System follows the OS and restores that palette after dark. The public appearance control uses a separate local mode key `routineos-guest`. Public pages default to System. On authenticated routes the existing `routineos-appearance` cache aids first paint while account settings load. With storage unavailable, palette selection is temporary. No new account fields or tokens are stored.

## Command Center

The wide column contains a personalized welcome, study activity and date selector. The narrow column contains the Copilot shortcut, goals and the last seven days of habit checks. Rows stack through 760px. The date control switches to two rows through 480px. Use semantic HTML for all actionable text. A visible day dot indicates a saved plan. Ordered blocks display recorded durations. Explicit checks determine Done, Missed and No check. A dash is unknown even if a habit was due.

The weekly chart connects only adjacent observations and keeps a point at zero. Each focusable day provides the raw hours or a missing state. Goal progress and the focus clock reuse the SVG orbit. A full ring means the display has reached its visual limit. The percentage and numerator preserve over-target values. Use the existing comparison tables for planned and actual data. Simulation Studio and [Experiment Lab](PHASE_8_VISUAL_ACCEPTANCE.md) are active. Lab uses the existing flask illustration, lettered A/B keys, cyan and magenta outcome bars, a violet action and a keyboard-readable daily breakdown. Reduced motion removes its entrance and progress transitions. [Digital Twin](PHASE_4_VISUAL_ACCEPTANCE.md) now has a live Command Center link. Its hero reserves space for the twin artwork and its chart provides daily values and counts in text. See [artwork](VISUAL_ASSET_REGISTRY.md) and [motion](MOTION_GUIDELINES.md).

## Phase 9 · Memory and Knowledge

An original inline SVG network marks this workspace. Cyan nodes, violet links, magenta conflict accents and text statuses use the existing surfaces. Narrow layouts stack editing tools and provide the same graph in a keyboard list. [Visual acceptance](PHASE_9_VISUAL_ACCEPTANCE.md) covers all four themes.
