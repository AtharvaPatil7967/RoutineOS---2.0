# Phase 2 screen migration checklist

Recorded before editing any screens. The reference is the Phase 1 working tree. I means integration.mjs (including API checks), J means local-acceptance.mjs journeys, U means local-ui-audit.mjs route captures and P means phase1-ui.mjs. These references identify existing coverage, which may be limited to a route visit. Paths under API omit /api/. All private routes also use the authenticated shell and settings.

| Route | Destination | Purpose and retained features | API | Prior tests | Planned design and components | Acceptance |
| --- | --- | --- | --- | --- | --- | --- |
| / | Public | Product tour, sample week, feature tabs and sign-in links | auth/me (shell) | I U | Themed editorial header and landscape, labeled example | Switch preview and follow auth links |
| /login | Sign in | Password and demo session | auth/login, auth/demo, auth/me | I J U | Brand, labeled inputs, reveal password, error status | Valid login persists, invalid credentials stay on form, demo only in isolated dev |
| /register | Register | Name, email, password, validation | auth/register, auth/me | I U | Shared auth panel, hints and busy state | Create a distinct owner, reject invalid and duplicate credentials |
| /dashboard | Command Center | Greeting, activity, goals, plans, habits, recent history, streaks, editor | dashboard, routines, plans | I J U P | PageHeader, StudyRhythm, Progress, next actions | Create and update today, review matched plan, show gaps and open coach |
| /planner | My Day | Select date, quick text, planner proposals, constraints, templates, ordered blocks | draft, planner, templates, plans, routines | I J U | Day navigation and date summary, editor and disclosure | Review before writing, keep date, template reuse and plan changes |
| /daily-log | My Day | Search, filter, create, edit, delete and review daily totals | routines, routines/[id] | I J U | Day navigation, history list and routine dialog | Keep historical date, preserve durations, validation and confirmation |
| /habits | My Day | Schedule, create, edit, pause, resume, mark checks | habits | I J U | Day navigation, history strip and observed coverage | Retain done, missed, paused and unlogged distinctions |
| /focus | My Day | Presets, custom time, session controls, review and history | focus, routines | I J U | Isolated timer, progress, recoverable session panel | Refresh, pause, resume, finish, cancel, confirm logging |
| /goals | Goals and Growth | Set and revise numeric targets, periods and progress | dashboard, goals | I J U | Filter progress panels, target editor, period links | Decimals persist and historical targets remain unchanged |
| /calendar | Timeline | Month/week, due habits, record and plan details, conversion and comparison | plans, plans/[id], plans/convert, routines, routines/[id], habits | I J U | Day navigation, legend and dated list | Deep links, history edits, plan and activity controls work |
| /analytics | Intelligence Hub | Ranges, metric chart, streaks and patterns | analytics/longterm, evidence | I J U | Chart frame, table, coverage and links | Switch series and dates, retain zero and gaps |
| /weekly-analysis | Reports | Week controls, daily summaries, goals and review | analytics/weekly | I J U | Period navigation and grouped chart alternatives | Historical week and target values match |
| /monthly-review | Reports | Month navigation, previous period and next month guidance | evidence | I J U | Comparison table, dates and observed coverage | Periods align, missing comparisons stay unavailable |
| /assistant | AI Copilot | Conversation history, rename, delete, suggestions, streamed responses, cancel, retry and sources | assistant | I J P U | Mode, evidence, conversation and composer panels | Owner history persists and fixture errors support fallback |
| /settings | Settings and Privacy | Account, scoring, coach, reminders, export, demo controls | settings, backup/export, backup/seed, backup/clear, auth/logout | I U | Grouped sections, appearance, confirmation and feedback | Save and reload, validate, export, protect destructive actions |

The development-only /design-system gallery remains a Phase 1 tool outside the 15 product screens. Preserve its production 404, public offline fallback, 13 aliases and five planned navigation entries. [Verification results](FEATURE_PARITY_REPORT.md).
