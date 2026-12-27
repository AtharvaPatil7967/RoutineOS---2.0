# Temporal event contract · 11.0

The response envelope includes the calculation version, source and current UTC date. Each event is projected from its live source.

| Field | Meaning |
|---|---|
| id | Entity, canonical reference, date, category and discriminator. Duplicate IDs collapse before display |
| owner, source | Server-derived account pseudonym and synthetic or user-entered classification |
| entity, ref, version | Canonical source, opaque key and source row version, update instant or state when a counter is absent |
| category | Routine, Plan, Activity, Habit, Focus, Goal, Learning, Assessment, Achievement, Experiment, Recovery, Optimization, Decision, Milestone, Simulation or Memory |
| date | ISO date on the source, otherwise UTC date of a documented action |
| at, created | Optional event instant and source creation instant. A creation time is only used for the event it actually dates |
| duration | Observed or planned minutes where supported. A null duration has no quantitative meaning |
| status | Observed, Recorded, Planned, Hypothetical or Recommendation |
| description, links, evidence | Escaped plain text, authorized graph references and canonical source references |
| metric, value | Optional calculation tag and supported numeric value |

The source version is not a general database revision number. Unversioned observations can have the same tag after a correction. Freshness also compares projected values. An account pseudonym can rotate after a local key change. Date-only events have no invented local midnight or inferred ordering. Existing UTC date keys survive daylight-saving changes and browser locale differences. Current settings store no individual timezone field. The calendar may select a local day, which is passed as the same date key.

Recommendations are generated events. Scenario saves stay hypothetical. Plan-window records describe the proposed or applied window. A checked block is completion metadata, without a reliable execution timestamp. A cancelled trial with no cancellation timestamp is labeled by current state at its dated creation record. Decision text is excluded. A dated, explicitly entered personal milestone is visible in its owner's timeline.
