# Context-aware interventions · M19

Open AI Copilot → Privacy & reminders. Enable the feature, choose categories and quiet hours, save, then select Check now. Opening the page reads preferences only. The authenticated route evaluates at most one displayed reminder per request, using the selected order. No background polling, push delivery or schedule write occurs.

| Category | Required evidence | Action |
|---|---|---|
| Learning | Current due reviews | Open the queue |
| Decisions | Confirmed or revised decisions due by today | Inspect criteria privately |
| Experiments | Assigned observation due | Check the original protocol |
| Recovery | Pending disruption proposal | Inspect and recheck freshness |
| Capacity | Movable minutes exceed estimated capacity | Check protected time in My Day |
| Goals | Forecast service returns possible shortfall with measured progress | Inspect assumptions |
| Memory | Both permissions and stale references | Review sources manually |

Each response gives a trigger category, evidence, reason, timestamp, limitation and destination. Missing measurements alone do not generate urgency. The server stores owner-scoped preferences, delivery date, count and the last feedback and cooldown per category in UserSettings. Simultaneous changes use the settings timestamp for conflict detection.

The default is off. Quiet hours use UTC, start inclusive and end exclusive. Equal hours disable quiet time. A category has a 24-hour cooldown, with three displays per UTC date across categories. Snooze shortens the cooldown to one hour. Dismissal and helpful feedback use a day. Marking an item irrelevant mutes it for seven days. No psychological interpretation or model training occurs.

## Checkpoint 12C

Changed preferences.ts, interventions.ts, Controls.tsx, the control route, assistant composer and synthetic tests. Unit checks covered opt-in, overnight quiet time, snooze and the daily limit. The browser and authenticated checks are recorded in the [evaluation](AGENTIC_AI_EVALUATION_REPORT.md). Availability depends on browser support and underlying evidence. Next checkpoint was 12D, visual acceptance and final regression.
