# Workspace navigation

The [Phase 2 matrix](SCREEN_MIGRATION_MATRIX.md) includes child routes. Planner, Activity log, Habits and Focus share dated links using `?date=YYYY-MM-DD`. Timeline opens the selected calendar day. A bare planner link retains the tomorrow default. Starting a timer always records today. A historical Focus link filters recent sessions. Weekly and monthly reviews link to one another. Journal remains planned. Memory and Knowledge is available at /memory with Library, Knowledge graph and Controls tabs. The Command Center links to Simulation Studio and Experiment Lab. My Day includes an active experiment summary. A supported strategy can open a specific pending proposal via the planner's proposal query parameter.

[Configuration](../../src/components/layout/navigation.ts) defines label, Lucide icon, authentication requirement, href, availability, mobile label, aliases and optional children or coach question. The same configuration supplies the rail, drawer, bottom links and searchable destinations. Only authenticated workspaces use this shell. The public landing and auth pages retain existing paths. Visibility is a presentation rule. The existing proxy and owner-scoped API checks enforce access.

| Group | Workspace | Current destination and live children | Compatible paths |
| --- | --- | --- | --- |
| Workspace | Command Center | /dashboard | /command-center |
| | My Day | /planner, /daily-log, /habits, /focus | /my-day, /my-day/plan, /my-day/log, /my-day/habits, /my-day/focus |
| | Goals and Growth | /goals | /growth |
| | Timeline | /calendar | /timeline |
| Personal intelligence | Digital Twin | /digital-twin | — |
| | Intelligence Hub | /analytics | /intelligence |
| | Simulation Studio | /simulation | — |
| | Experiment Lab | /experiments | — |
| | Memory and Knowledge | /memory | — |
| | AI Copilot | /assistant | /copilot |
| Management | Journal | Planned | — |
| | Reports | /weekly-analysis, /monthly-review | /reports, /reports/weekly, /reports/monthly |
| | Settings and Privacy | /settings | Already canonical |

[Route map](../../src/components/layout/routes.json) drives temporary redirects in [Next config](../../next.config.ts). Existing bookmarks remain canonical. Retain search parameters such as a selected date or question. A direct match marks the page current and a child selects its parent. Planned workspaces have a clock, a key, null destination and no command. Expand the compact rail for child links or use search. Store the rail preference on the device independently of appearance.

Today, My Day, Focus and Copilot are the quick links. More opens the scrollable navigation drawer. Keeping the timer directly accessible is a deliberate adjustment to the Phase 0 proposal. Timeline is available through More and search.

Ctrl+K, Command+K or the search button opens a modal combobox. Search matches display text, workspace names, paths and aliases locally. Up/down wrap, Enter executes the selected command, Escape dismisses and focus returns. No matches has an announced state. A modal already open takes precedence. Log activity invokes the existing editor. Contextual Copilot links prefill an editable question without sending it. No notification inbox or placeholder action was introduced.

For a new workspace, add a working authenticated page and authorization tests first. Update aliases, status, icon, label and mobile placement together. Check active parent, keyboard and drawer access, old links and query preservation. See [navigation tests](../../tests/navigation.test.ts).
