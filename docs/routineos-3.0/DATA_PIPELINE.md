# Local intelligence pipeline

```mermaid
flowchart LR
    U[Signed-in Intelligence Hub] --> N[Next.js owner check]
    N --> D[(Local PostgreSQL)]
    N --> M[Minimal projection]
    M --> V[Private validation and cutoff]
    V --> C[Canonical rows]
    C --> F[Versioned features and quality]
    F --> R[Next.js response checks]
    R --> D
    R --> U
```

1. An explicit check requests a current report. Read one owner in a repeatable-read transaction. Restrict routine, plan, focus and habit checks to the trailing 1,100 dates. Load applicable habit definitions and goal targets. Enforce caps before sending. Use keyed references instead of names, labels, notes, account details or credentials.
2. [Validation](../../intelligence-service/app/pipeline.py) verifies types, ownership, source, zone and timestamps, then excludes unavailable versions and out-of-window observations. It quarantines every participant in a duplicate identifier or business key and validates check parents. Invalid inputs receive an issue with index, hashed reference, severity, category, reason and remediation. No invalid snapshot is persisted.
3. Normalize sorted copies. For study, synchronized hours/minutes within 0.01 hour count once. Standalone minutes and totals of at least 60 take precedence over conflicting hours. Smaller unsynchronized minute values are legacy remainders added to hours. Round hours to the nearest minute. Both absent stays unknown. Sleep uses the stored total, else both night and nap components. A clock disagreement is a warning. Exercise sums available run and workout minutes, with null when both are absent. Distance never becomes time.
4. [Generate one as-of feature vector](../../intelligence-service/app/features.py). Rolling windows intersect the requested dates and use nonmissing values. Counts expose partial windows. Changes in source versions change the digest. The same validated inputs and cutoff give the same digest and features. Computation time is separate. Future schedules are excluded with a different category of feedback from invalid future observations.
5. Verify response shape, owner, source, cutoff, version and references. Acquire the owner transaction lock, reread the source projection and discard a changed result. Upsert one latest snapshot per owner. Mutation triggers use the same lock and clear that row. A new cutoff replaces the previous snapshot. No historical training snapshot archive is implied.

## Limits on reconstruction

UpdatedAt approximates the current version's availability for routines, plans and goals. A revision overwritten on the same date cannot be recovered. The connector gives unversioned habit, check and focus state the extraction cutoff rather than claiming the state was known historically. A detached caller must provide trustworthy version timestamps. The pipeline cannot recover deleted inputs or old data values from the current database. No goal outcome, daily score or post-cutoff observation is used for a prediction. Fitting and label construction remain future work.
