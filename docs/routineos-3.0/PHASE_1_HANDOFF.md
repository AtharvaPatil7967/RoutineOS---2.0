# Phase 1 handoff

Historical entry brief from Phase 0. For implemented decisions and local verification see the [Phase 1 execution report](PHASE_1_EXECUTION_REPORT.md). The [Phase 2 handoff](PHASE_2_HANDOFF.md) carries remaining work.

## Entry state

RoutineOS 2.0 works from the verified checkout, with existing modifications still in place. Phase 1 can proceed with synthetic data and the built-in UI stack after scope review. Phase 0 created architecture documentation only. Use [repository inventory](PHASE_0_REPOSITORY_AUDIT.md), [UI spec](UI_UX_SPECIFICATION.md), and [verification](BASELINE_VERIFICATION.md) as inputs. Follow AGENTS and the installed Next.js docs before implementing.

## Phase 1 scope and order

1. Agree on navigation labels, responsive layout and information priority for Command Center, My Day, Goals and Growth, Timeline and the future intelligence workspaces. Keep the public auth route contract and safe migration paths visible in the prototype.
2. Prototype semantic tokens and component contracts for field validity, charts/evidence, dialogs, dense tables, panels, actions and asynchronous states. Start with existing Tailwind/Lucide/Recharts and current theme/reduced-motion behavior. Add dependencies only after specific approval and an evidence-driven need.
3. Use synthetic representative states that include no records, recorded zero, stale evidence, a wide interval, a refused prediction, unavailable provider, permission denial, and stale-plan conflict. Include an accessible chart table and keyboard confirmation.
4. Validate at 320/390/768/1280px and both themes. Check focus order, keyboard escape/return, reduced motion, text and non-text contrast, visual density and screen-reader announcement of errors and job/stream statuses.
5. Publish a design token sheet, primitive states, navigation map, route-compatibility checklist, screenshots and a parity matrix for Phase 2. Keep any prototype feature-gated until cohesive review. Re-run lint, typecheck, unit/build and key Chromium workflows after implementation.

## Exit criteria

Every required workspace has a reviewed layout and states. Shared tokens meet the contrast commitments in the [UI spec](UI_UX_SPECIFICATION.md), essential actions have visible focus, and prototypes meet reflow and touch target targets. No existing logged data or functional entry point is lost. The design makes verified values, uncertainty and insufficient evidence legible without relying on color alone. Phase 2 proceeds only after visual/accessibility review and parity acceptance criteria are documented.

## Gates carried forward

- **No design-system blocker.** A verified personalized dataset is mandatory for claims about real historical performance and remains unavailable. Use synthetic scenarios and abstention patterns in Phase 1.
- **Critical hosted blocker.** Historical Supabase permissions evidence remains unresolved. The design phase is local. Staging, production approval, backup/restore, live provider entitlements and physical-device testing are distinct later gates. [Security audit](SECURITY_AUDIT.md)
- **Engineering watch items.** Shallow working-tree baseline, existing mixed component styles and a nested-copy build warning. Begin from an explicit reviewed source snapshot. Preserve authenticated route semantics and add automated parity tests during Phase 2. No Phase 1 implementation is included in this handoff.
