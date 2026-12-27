# Experiment data contract · 8.0

[Schema](../../prisma/schema.prisma) · [Local upgrade](../../prisma/upgrades/3.3-lab-local.sql) · [Runtime validators](../../src/lib/labContract.ts)

One PersonalExperiment per trial. Unique primary ID, User foreign key with cascade, owner/creation index, scoped role policy and server-side predicates. The app derives synthetic or user-entered classification. The local upgrade verifies the database name and loopback address. The isolated runner also checks its target before applying additive SQL.

| Field | Meaning |
|---|---|
| id, userId, source, createdAt | Server identity and origin. Never client-controlled. |
| version | Optimistic concurrency number starting at 1. Incremented on accepted changes and invalidation. |
| protocol | Template index, title, research question, hypothesis, eligible days, A and B labels, primary metric, optional automatic secondary, item description, start, pairs, gap, method, optional manual letters, minimum per arm, meaningful threshold, time reserves, fixed analysis identifier assigned-mean-difference-v1 and server seed. |
| history | Prior draft definitions with edit time. Revision = length + 1, at most 100. A revision clears the preview and retains the seed. |
| sequence | Array of unique ordered day and assigned A/B entries. Final date = start + (2 × pairs − 1) × (1 + gap) UTC days. |
| approvedAt, state, pauses | Explicit consent timestamp, stored state and inclusive stop spans. Scheduled becomes active by date at read time. |
| entries | Day-keyed object. At most one entry per assignment. Actual A/B/other, missed, deviation, note up to 160 characters, optional integer amount and denominator, server timestamp. |
| report | Nullable versioned arm summaries, A minus B, optional test, review arm, reasons, status, revision, classification, calculation time and evidence digest. |

## Allowed changes

Draft → ready by review. Draft or ready → new draft revision by editing. Ready → scheduled or active only with explicit approval. Scheduled or active → paused. Resume returns to scheduled or active without moving dates. Draft, ready, scheduled, active or paused → cancelled. Cancellation stops collection and blocks analysis. Active or paused → completed after the last observation date. Evaluation → insufficient or evaluated. No further test against an unchanged report. Corrections return results to completed. Deletion is available in every state and removes the entire aggregate, including its revision history. Linked personal logs and independent plan decisions survive.

Only approved, elapsed or current assigned dates outside pauses accept records. Corrections are possible in active, completed, evaluated and insufficient states. Duplicate creates and stale versions conflict. The API requires explicit replacement of an existing observation. A missing report after source change requires another evaluation. Up to 40 experiments per owner and classification.
