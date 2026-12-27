# Learning contract · 10.0

All records are private to the signed-in user and partitioned by server source (synthetic or user-entered). Graph nodes and learning rows include IDs, version, creation and update times, state, origin and optional source reference. Graph edges are immutable facts with owner, source, timestamp, endpoint IDs and explicit proof. Replacing an edge creates a new ID. Review attempts inherit the item scope and are ordered within its versioned history. Derived observations inherit parent timestamps and scope.

| Concept | Storage and evidence | Unit |
|---|---|---|
| User goal, project, practical task | Existing Goal or plan-block reference via Phase 9, or authored Goal, Project or Task node | Linked actions |
| Skill, subskill | Skill PART_OF a goal, project or skill | Objectives |
| Milestone | Milestone PART_OF project, goal or skill | Demonstrated / total |
| Objective | Objective node with rule, minutes, priority and optional UTC deadline | Threshold %, consecutive passes or explicit confirmation |
| Prerequisite | REQUIRES or DEPENDS_ON directed edge | Dependency |
| Resource | Resource label or address and RELATED_TO or REQUIRES link | Reference |
| Activity | Activity row with optional task ID, source session and note | Minutes, completion |
| Assessment | Assessment PART_OF Objective, quiz rows reference assessment node | Version and ordered questions |
| Attempt | Attempt row references exact quiz row | Counts and score |
| Review | Review row, due date and ordered outcome history | Days and minutes |
| Evidence | Derived observation with record ID, objective and source | Method-specific result |

The composite owner, source and objective foreign key prevents a cross-account parent. Unique keys scope submissions and linked sessions. Objective and assessment deletion through generic graph controls is blocked. Quiz replacement archives the old key. Learning facts persist with the account. Corrections withdraw observations from current calculations and keep a historical marker. Linked session edits invalidate and clear their copied payload.

Starter templates cover DSA, full stack, ML, deep learning, generative AI, agentic AI, data engineering and cloud/DevOps. Users can edit the proposed labels before adding a test objective and a dependent practical one, or build a custom graph. Templates confer no progress.
