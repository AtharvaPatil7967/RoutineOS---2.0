# Visual acceptance · Memory and Knowledge

The [isolated browser suite](../../tests/memory-ui.mjs) captured Chromium workspaces from a synthetic account. Fixed app bars were hidden in the component screenshots. No personal account data, downloaded artwork or externally generated graphs were used.

[Library and conflicts](memory/library.png) · [Privacy controls](memory/controls.png) · [Keyboard list and dependencies](memory/keyboard.png)

| Theme | Desktop | Phone | Narrow phone |
|---|---|---|---|
| Midnight Aurora | [1440](memory/midnight-1440.png) | [390](memory/midnight-390.png) | [320](memory/midnight-320.png) |
| Emerald Forest | [1440](memory/forest-1440.png) | [390](memory/forest-390.png) | [320](memory/forest-320.png) |
| Cosmic Violet | [1440](memory/violet-1440.png) | [390](memory/violet-390.png) | [320](memory/violet-320.png) |
| Daylight Studio | [1440](memory/daylight-1440.png) | [390](memory/daylight-390.png) | [320](memory/daylight-320.png) |

## Interaction and corrections

The original design uses an inline neural illustration in the header. This decorative SVG is hidden from accessibility tools and stays separate from user graph data. Violet and cyan indicate selection and node type. Conflict labels and explanatory text supplement color. Motion for panels, evidence, memory state changes and graph navigation is confined to the no-preference media query.

Initial radial placement made the four-step task trace hard to read in narrow views. The explorer now recognizes short unbranched PART_OF or CONTRIBUTES_TO chains, puts the root first and displays labels between levels. It observes viewport size changes and recenters the graph. For larger neighborhoods, users may pan, scroll, zoom or switch to the list. The editor exposes the selected label and evidence even when a long label is abbreviated in the diagram.

The dedicated test checks 12 theme/width combinations for document overflow and verifies that every button in the four-node trace fits within its map at 100% zoom. It uses the keyboard to select List view, a task and Dependencies. Additional steps exercise saved settings, a new preference, conflict presentation and controls. The larger responsive suite covers empty and normal workspace pages. These checks used reduced motion and desktop Chromium viewports. No physical-device or assistive-technology certification is claimed.
