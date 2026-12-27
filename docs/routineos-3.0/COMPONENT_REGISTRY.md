# Component registry

## Phase 2 additions

| Source | Use |
| --- | --- |
| [Access](../../src/components/ui/Access.tsx) | Login and registration form, pending and validation states, password reveal and gated demo |
| [Day](../../src/components/ui/Day.tsx) | useDay, DayNav and DayOverview supply query date, My Day links, planned and recorded totals, editor and confirmation |
| [ActivityReview](../../src/components/ui/ActivityReview.tsx) | On-demand habit and focus review for the selected analytics period |
| [Workspace styles](../../src/app/workspaces.css) | Theme bridge for chart and editor controls, responsive layouts, day switch and forms |

## Shared controls

Import individual modules from `@/components/ui`. Use the authenticated development gallery at `/design-system` for labeled fixture examples. The gallery has no model invocation, owner-data query or application writes of its own. The surrounding shell still uses the signed-in profile. Use a fresh demo when capturing screenshots.

## Interfaces

| Source | Exports and required inputs | Usage |
| --- | --- | --- |
| [Controls](../../src/components/ui/Controls.tsx) | Button takes native attributes and optional primary, secondary or danger tone. Form accepts native form props. Input, DateControl, Select, Checkbox and Switch require label and accept native props. | Default button type is button. Opt into submit explicitly. Input error text is linked and announced. |
| Controls | Tabs takes label and an array of name/content pairs. Tooltip takes text and children. Dropdown takes trigger, label and a render function receiving close. | Tabs support arrows, Home and End. Focus as well as hover reveals the tooltip. Escape dismisses popups. Use real buttons for actions. |
| [Dialog](../../src/components/Dialog.tsx) and Controls | Dialog and Drawer take title, children and onClose. Confirmation additionally takes onConfirm. | Mount on demand. Use a descriptive title, visible dismissal and explicit confirmation for writes. Preserve native modal behavior and restore focus. |
| [Workspace](../../src/components/ui/Workspace.tsx) | Workspace, Panel, Grid and SplitPanel take children and optional className. PageHeader takes title, optional context and actions. SectionHeader takes title, optional icon and children. | The shell owns main. Place one page heading and named sections inside. |
| Workspace | Metric takes icon, title, numeric value or null and unit. Change takes delta and unit. Progress takes label and percent. Feedback takes kind and children. | Zero is a measurement. Use null for missing. Progress clamps to 0–100. Feedback kinds are loading, empty, error, toast, offline and unavailable. Errors use alert, other states use status. |
| [Series](../../src/components/ui/Series.tsx) | TimeSeries takes title, unit and Point[]. Point requires label and nullable observed. Optional target, estimate, range tuple, prior, variant and outcome. ChartFrame takes title and children. ChartLegend takes keys and interval flag. DataTable takes caption, headers and rows. | Use named units and disclose gaps. Keep the equivalent table accessible inside the figure. |
| [StudyRhythm](../../src/components/ui/StudyRhythm.tsx) | Default export takes days with label and nullable hours, total hours and logged count. | Seven daily tracks, visible hour labels, patterned gaps and weekly report link. The public WeekStrip is independent. |
| [Evidence](../../src/components/ui/Evidence.tsx) | EvidenceCard takes kind, title, source and children. InsightCard takes title and evidence. RecommendationCard takes title and basis. | The evidence kinds are Observation, Estimate, Hypothesis, Experimental result and Unavailable. An insight is framed as a hypothesis. Provide source and coverage. |
| Evidence | Indicator takes type (Data, Prediction, Model or Tool) and status. Uncertainty takes low, high, unit and method. Proposal takes change and onReview. | Separate availability from confidence. A review callback opens a preview. It must never silently apply changes. |
| [AppShell](../../src/components/layout/AppShell.tsx) | Navigation and NavItem are internal shared group and item renderers. [CommandPalette](../../src/components/layout/CommandPalette.tsx) takes commands and close. Command requires icon, label and run with optional keywords. | Supply only supported actions. Mobile and desktop consume one navigation model. |

## Composition examples

```tsx
<Workspace>
  <PageHeader title="Study" />
  <Panel>
    <SectionHeader title="This week" />
    <Progress label="Weekly study target" percent={completion} />
    <TimeSeries title="Study hours by day" unit="h" data={days} />
  </Panel>
</Workspace>
```

```tsx
<EvidenceCard kind="Observation" title="Coverage" source={sourceLabel}>
  <p>{coverageText}</p>
</EvidenceCard>
<Proposal change={changeSummary} onReview={openPreview} />
```

Supply a meaningful empty state before attempting to render an unavailable percentage or empty series. Keep mutation authorization and validation outside presentation components. See [token and chart guidance](DESIGN_SYSTEM.md).
