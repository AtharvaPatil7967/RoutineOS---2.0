# UI and UX specification

## Phase 2 implementation

The [screen matrix](SCREEN_MIGRATION_MATRIX.md) covers public access and all signed-in routes. Show scheduled quantities alongside recorded totals. Use checkmarks only for the saved plan, explicit observation counts for habits and gaps in charts for unavailable days. See [visual acceptance](PHASE_2_VISUAL_ACCEPTANCE.md) for responsive evidence.

## Phase 1 implementation note

The authenticated shell, Command Center and Copilot foundation now use the [design system](DESIGN_SYSTEM.md). The [navigation map](NAVIGATION_ARCHITECTURE.md) keeps existing routes canonical, supports future aliases and retains direct mobile Focus access. The table below records the Phase 0 review and longer-term proposals. Further screen migration remains Phase 2 work.

## Phase 0 screen audit

Reviewed fresh synthetic Chromium captures of all 15 routes in both themes at 1280×900. The browser suite also checked 320/390px mobile journeys, keyboard entry points and public-only offline fallback. Templates are inside Planner. The landing uses its own light brand palette. Screen-reader and physical-device behavior remain unverified. [Light contact sheet](../../scratch/phase0-d1d31863/phase0-ui/light-contact.jpg) · [Dark contact sheet](../../scratch/phase0-d1d31863/phase0-ui/dark-contact.jpg)

| Current page | Observed friction or useful baseline | Future destination and required content |
| --- | --- | --- |
| / | Editorial landing and branded illustration differ from the authenticated card system. | Keep public landing. Adopt shared typography, brand and login path. |
| /login | Labeled password and demo affordance, single card relies on subtle surface boundaries. | Keep route. Field errors, show/hide control, busy state and demo distinction. |
| /register | Similar card hierarchy with extra fields and announced errors. | Keep route. Shared auth form patterns, accessible validation, clear consent copy. |
| /dashboard | Strong greeting and day summary. Plan, goals, habits and progress compete across cards. | /command-center. Prioritize next action, today, evidence updates and forecast status. |
| /daily-log | Activity history with search/filter and edit icons. Creation and history share a screen. | /my-day/log for editable entry, /timeline for history. Preserve query/date and edit intent. |
| /calendar | Month grid makes dates accessible visually. Empty dates and state glyphs are dense on mobile. | /timeline with calendar agenda, date route, keyboard date navigation and source details. |
| /analytics | Many top-level metrics, metric switcher and a large chart empty region. | /intelligence with pattern tabs, data sufficiency, source drill-down and alternative chart table. |
| /goals | Target cards separate tabs/widgets from day planning and effective target history. | /growth with target revisions, milestones, goal-to-action links and actions. |
| /weekly-analysis | Score and reports use stacked review panels with date/week transitions. | /reports/weekly with active date/range, coverage, actionable follow-up and evidence. |
| /monthly-review | Dense month-to-month table with good period context and horizontal mobile scroll. | /reports/monthly with metric grouping, compare table/cards and explicit null vs zero. |
| /assistant | History, examples, draft and mode are visible, service actions and evidence still share one vertical region. | /copilot with evidence panel, conversation list, status/cancel and reviewable proposals. |
| /planner | Quick logging, suggestions, reuse and templates compete for the same viewport. | /my-day/plan with capacity, agenda, locked blocks, proposals and separate template drawer. |
| /habits | Setup and daily checks share space. Weekday controls rely on compact implicit conventions. | /my-day/habits with focused daily checklist, schedule editor and missed/unknown states. |
| /focus | Prominent timer and presets, switch modes and logging controls compete below the timer. | /my-day/focus with uncluttered active timer, notes, pause/resume and confirmed link to actual log. |
| /settings | Privacy, appearance, scoring and device controls use dense stacked panels. | /settings with appearance, time zone, preferences, integrations, AI consent, export, deletion and reminders tabs. |

Shared [AppShell](../../src/components/layout/AppShell.tsx#L29) offers grouped desktop navigation, mobile shortcuts and a drawer. Flat targets repeat across computed views and rely on exact pathname highlights. Several older pages use utility classes while newer coach/focus pages use semantic panels from [globals.css](../../src/app/globals.css). Some routes implement distinct spinners, empty cards and alerts. Reuse [Dialog](../../src/components/Dialog.tsx), form hint patterns, chart scales and theme infrastructure, and replace repetitive surface/layout patterns through one component contract. Existing reduced-motion CSS and tested focus controls are baseline behavior. Audit focus order and errors across new states rather than using screenshot appearance as accessibility evidence.

## Proposed information architecture

Emphasize next action, supporting evidence, and measured outcome. Use a split desktop workspace (navigation, main work surface, optional evidence drawer). Tablet collapses the drawer. Mobile starts on Today and puts detail in full-width sheets with back navigation and preserved filter state. Limit persistent bottom navigation to Home, My Day, Timeline, Copilot and More. Expose search/command palette only alongside visible navigation and keyboard shortcuts.

| Workspace | Proposed route | Required views and components |
| --- | --- | --- |
| Command Center | /command-center | Today status, capacity, next action, goal delta, refined evidence cards and optional intervention history. |
| My Day | /my-day | Overview, agenda and locked blocks, time budget, daily logging, template library, habits and focus. Suggested changes open an editable diff. |
| Goals and Growth | /growth | Targets/revisions, milestone detail, goal/action trace, skills and due learning assessment queue. |
| Timeline | /timeline | Calendar, chronological feed, filters, detail/source view, replay scrubber with readable ordered steps. |
| Digital Twin | /digital-twin | As-of profile, observation coverage, dimensions, source provenance and uncertainty/exclusions. |
| Intelligence Hub | /intelligence | Prediction, disruption inbox, behavior patterns, task estimates, evidence chart and feedback. |
| Simulation Studio | /simulation | Baseline/scenario inputs, assumptions, feasibility and tradeoff comparison, job/timeout status, plan proposal. |
| Experiment Lab | /experiments | Protocol builder/consent, assignment and exposure timeline, progress, results, uncertainty and stop controls. |
| Memory and Knowledge | /knowledge | Evidence memory, search, accessible network/list, source trace, correction and forget controls. |
| AI Copilot | /copilot | History, keyless/provider label, evidence drawer, streaming, retry/fallback and confirm/decline proposals. |
| Journal | /journal | Decision list, entry form, evidence selection, outcome review and privacy controls. |
| Reports | /reports | Weekly/monthly/strategy tabs, range selection, observations and comparison export when authorized. |
| Settings and Privacy | /settings | Account, appearance, time zone, scoring, notices, consent history, sources, quotas, export and erasure status. |

As 3.0 surfaces reach parity, use temporary same-origin redirects or aliases and update Proxy matcher before exposing them. Preserve date, week offset, assistant prefills and safe return URLs via allowlisted mappings. Ensure legacy confirmation endpoints retain behavior and deep links from saved conversations keep opening their corresponding sources. Preserve /, /login, /register and /settings. Maintain 2.0 through a feature flag during rollout. Provide active, empty, thin evidence, loading, inline error, safe retry, stale, conflict, permission and offline states for every workspace. Long jobs show elapsed state, timeouts and cancellation.

## Token and component validation

Use the requested palette as a seed. Reuse dark `#0c1017` background, `#161e29` surface, `#263344` decorative border, `#5ee0bb` primary, `#8c9eff` intelligence and `#f0bb65` attention. Light equivalents are `#f5f7fa`, `#ffffff`, `#dce4ec`, `#087f70`, `#4f46c8` and `#a16207`.

| Foreground role | Dark against bg / surface | Light against bg / surface |
| --- | --- | --- |
| Primary | 11.66 / 10.27 | 4.57 / 4.91 |
| Intelligence | 7.67 / 6.75 | 6.43 / 6.90 |
| Attention | 10.89 / 9.59 | 4.59 / 4.92 |
| Decorative border | 1.49 / 1.31 | 1.20 / 1.28 |

WCAG 2.2 AA targets include 4.5:1 normal text and 3:1 for essential UI graphics/controls. Decorative borders cannot communicate a control boundary alone. Specify stronger dedicated UI borders and focus rings, validate text-on-filled-accent, hover, disabled, tooltip and chart labels separately. Avoid fading light primary/attention text. Never encode forecast uncertainty, rest or alert severity by color alone. Use directly labeled series, patterns, markers and accessible table summaries. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

Prototype layout, navigation, buttons, form field/errors, modals, tables, status surfaces, evidence card and chart primitives in Phase 1. Use readable typographic hierarchy and a documented motion system for transitions, drag results and progressive disclosure. Prefer CSS and native focus, honor reduced motion, return focus on dialog close, label screen-reader updates, and check minimum intended 44px touch targets. Test 320/390/768/1280px with keyboard and assistive technology before redesigning all features.
