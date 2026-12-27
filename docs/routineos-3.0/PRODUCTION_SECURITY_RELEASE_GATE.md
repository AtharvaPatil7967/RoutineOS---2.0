# Hosted decision · BLOCKED

The pre-existing Supabase audit reported disabled RLS and effective client reads on User, UserSettings, DailyRoutine, DailyPlan and Goal. These are prior findings. Current hosted grants and any past disclosure remain unknown. The local cluster denied the three simulated Data API roles access across 23 tables. Local evidence cannot close this finding.

## Required evidence before approval

- [ ] Record operator, target, access scope, maintenance window and explicit permission for staging. Verify a restricted backup and separate restoration including roles, policies and deleted-account reconciliation.
- [ ] Inventory exposed schemas, PUBLIC, inherited memberships, default privileges, table and column grants, views, sequences and executable functions. Check anon, authenticated, service_role, owners and BYPASSRLS. Include all current and hosted-only relations.
- [ ] Use [audit-access.sql](../../prisma/upgrades/audit-access.sql) and [protect-existing-tables.sql](../../prisma/upgrades/protect-existing-tables.sql) as reviewed inputs. Prepare a bounded target-specific migration. Remove unintended reads, writes and function access. Default deny across private tables. Ensure privileged roles cannot rely on bypass. Distinguish backend and migration identities.
- [ ] Confirm RLS and per-request owner scope under pooled connections. Verify negative anonymous and cross-user requests, positive authorized flows, role continuity, trigger behavior, erasure, export and migration rollback. Never rely on a local JWT automatically mapping to a hosted database identity.
- [ ] Approve private connectivity, TLS, rotation of database, JWT and worker secrets, session revocation, log redaction, rate and size limits, dependency advisory review and a tested incident plan.
- [ ] Review staged evidence, restore timings, rollback authority, monitoring and data-loss objectives. Obtain a **separate explicit production authorization** naming the exact change and destination.
- [ ] After an authorized operation, collect sanitized hosted role, API and application evidence. Keep external access restricted until it passes. A failed check requires containment and rollback without restoring insecure public grants.

None of these hosted boxes was checked by the local rehearsal.
