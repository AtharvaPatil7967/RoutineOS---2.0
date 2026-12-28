# Scenario data contract · 6.0

The [application schema](../../src/lib/scenarioContract.ts) and [worker schema](../../intelligence-service/app/simulation.py) define the accepted fields. Extra keys fail validation. Each request contains one to three unique draft keys. A saved scenario has a separate server-generated ID scoped by account and source class.

| Group | Fields and semantics |
| --- | --- |
| Identity | key is 1–80 letters, numbers, underscores or hyphens. name is trimmed to 1–60 characters and stays on the app side. |
| UTC dates | start is an ISO calendar date from today through today + 28. length is 1–7 dates. days contains distinct zero-based offsets. deadline counts dates included from start, 0 means already due. |
| Study | study gives minutes per selected date. policy adds to remaining study or replaces it throughout this draft. target is 1–10,080 minutes starting at zero or null for the active weekly study goal. |
| Goal evidence | A linked goal refers to the owner’s WEEKLY STUDY_HOURS target by effective date. Store measured day count, target and recorded Monday-to-cutoff progress. Limit the scenario to this week. Missing dates can understate progress. |
| Daily envelope | opening and closing form a half-open window within 0–1,440. available caps gross minutes. rest, personal, fixed, task and preferred spare are separate daily minutes, each 0–1,440. |
| Categories | task is additional daily work in work, college, exercise, travel, projects, personal or rest. Category is descriptive. Only rest and personal protection inputs create guaranteed reserves. |
| Extra timed blocks | Up to 12 entries, each with offset, kind (fixed, task or study), at (minute of day) and positive minutes. Split at midnight. These supplement the daily totals. |
| Evidence and sampling | rate in percent or null for historical adherence. Optional low and high percentages, iterations 0–5,000, integer seed 0–2,147,483,647. |
| Experiments | axis and signed integer change within ±1,440. shock and loss in minutes. See the [sensitivity rules](SENSITIVITY_ANALYSIS_FRAMEWORK.md). |

## Provenance and retention

Recorded study contributes to observed goal progress. Existing plan durations remain separate from proposals. Task durations come from entered estimates and saved planned durations. No independently measured elapsed-task distribution is available. Execution comes from the explicit rate or eligible historical pairs. Phase 5 baseline values are reference points only. Demo rows and explicitly configured integration fixtures remain synthetic. Editable preset inputs are hypothetical even on a user-entered account. Unsupported imported projections are rejected.

[SimulationScenario](../../prisma/schema.prisma) stores owner, source, input, createdAt, asOf, stale and a nullable JSON report. The report carries simulation version 6.0, feature version 1.0, baseline identifier, reference values, observed goal, inferred rate and pair count, daily ledger and experiment summaries. Creation time survives updates. The cutoff changes on rerun. No raw history, private token, forecast issue ID or model artifact is persisted here.

A snapshot reproduces the displayed results and allows numeric checks from the ledger. A fresh run reads current sources. It cannot restore deleted observations, the original historical projection, session registry or a past clock. Source inserts or edits invalidate owner reports. Deletion strips the entire owner’s derived reports conservatively, retaining only proposals and metadata. UTC rollover and a changed minute on a today-start scenario also mark reads stale. Delete removes the scenario. User deletion cascades.
