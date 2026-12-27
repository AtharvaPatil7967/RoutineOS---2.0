# Relationship registry · 10.0

The [executable registry](../../src/lib/memoryContract.ts) is authoritative. Work types are Goal, Skill, Project, Milestone, Objective and Task. Edges point from the left entity to the right. RELATED_TO is symmetric and is saved in canonical ID order.

| Relationship | From | To | Cycle check |
|---|---|---|---|
| PART_OF | Skill | Goal, Project or Skill | Yes |
| PART_OF | Objective | Skill, Milestone, Project or Goal | Yes |
| PART_OF | Assessment | Objective via Learning Studio | Yes |
| PART_OF | Project | Goal or Skill | Yes |
| PART_OF | Milestone | Goal, Project or Skill | Yes |
| PART_OF | Task | Objective, Milestone, Project, Skill or Goal | Yes |
| CONTRIBUTES_TO | Work except Goal | Goal | Yes |
| REQUIRES | Work | Resource, Skill, Task, Objective or Milestone | Yes |
| DEPENDS_ON | Work | Work | Yes |
| RELATED_TO | Any | Any other | No |
| SUPPORTED_BY | Memory, Strategy or Goal | Experiment, Resource or Memory | No |
| PREFERS | Explicit preference memory | Strategy | No |
| APPLIES_TO | Strategy, Memory or Experiment | Work | No |
| PRODUCES | Task, Project or Experiment | Resource | No |
| SUPERSEDES | Non-memory node | Same type | Yes |

All relationships require explicit user creation, nonblank basis, current active endpoints and matching owner and source. Self-edges, unknown types and duplicate endpoint/type tuples are rejected. Removing either endpoint cascades to its links. No edge can confer consent, promote evidence, infer effectiveness or change a canonical record. A SUPPORTED_BY link documents the user's rationale only. An inferred automatic-link queue is absent.

Hierarchy, prerequisites and supersession share a directed acyclic subgraph. Validation searches from proposed target toward source. Reaching the source rejects the edge. Traversal beyond 32 levels or 1,000 inspected dependency edges fails closed. This conservative combined rule can reject arrangements that would be acyclic within each type alone. Semantic navigation may cycle and uses visited IDs. Memory supersession is a separate verified conflict action.
