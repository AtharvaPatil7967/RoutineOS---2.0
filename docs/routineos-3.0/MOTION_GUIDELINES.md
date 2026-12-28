# Aurora motion guidelines

The application uses CSS transitions and keyframes. Timing comes from [base interactions](../../src/app/intelligence.css) and [Aurora overrides](../../src/app/aurora.css). Use the existing cubic-bezier(0.2, 0.75, 0.25, 1) easing for entrances. Keep data changes immediate in the accessibility tree.

| Trigger | Response |
| --- | --- |
| Route, tab, command or modal | Fade in with a 4px rise over 165–260ms. Preserve focus handling and Escape. |
| Navigation | Tint active destination, slide the drawer, change desktop rail width over 260ms. |
| Theme | Transition foreground and surface colors over 190ms. Switch foreground and background artwork together. |
| Dashboard | Enter cards, plotted series and schedule blocks over 230ms. Re-enter a metric when its displayed value changes. |
| Target or timer | Draw the actual fraction from the track over 340ms, then update stroke offset over 330ms. Keep the numeric display authoritative. |
| Check or milestone | Scale the check or award once over 295ms. Keep dashboard celebrations opt-in. |
| AI response | Pulse only within the busy status during an outstanding request. Stop or completion removes the indicator. |
| Analytics | Keep Recharts data animation off. A brief entrance on the chart layer avoids replaying individual points during resize. |

Document visibility pauses keyframes. Reduced motion disables transitions, animations and smooth scrolling, including pseudo-elements. There is no ambient loop. The clock continues tracking session time regardless of visual motion. Avoid timer-driven per-frame React state, moving backdrops and GPU-heavy scenes. Test both motion modes, keyboard activation, backgrounding, live data updates, cancellation and resizing before changing durations.
