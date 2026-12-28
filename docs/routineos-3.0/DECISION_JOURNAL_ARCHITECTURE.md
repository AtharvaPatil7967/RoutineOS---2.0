# Decision Journal · M16

The /journal page keeps a daily-log link and a focused editor. Drafts include a date, title, category, context, two to six distinct alternatives, one exact chosen alternative, reasoning, assumptions, expected outcome, explicit criteria, a review date, evaluation method and up to twelve existing graph references. A review window covers at most 366 inclusive dates.

| State | Permitted next operations |
|---|---|
| DRAFT | Edit, confirm or cancel |
| DECIDED or REVISED | Record an outcome, revise or cancel |
| AWAITING_REVIEW | Display state when the review date arrives. Same operations as the underlying decision |
| REVIEWED | Create a material revision, archive, or explicitly propose an eligible result |
| CANCELLED | Archive |
| ARCHIVED | Inspect or delete |

All states support confirmed deletion. Writes require the expected version. A revision stores the previous draft, its outcome if any, the revision reason and time before opening a new evaluation. History is capped at 30 revisions. Confirmed reasoning cannot be edited as a draft.

The knowledge graph stores a Decision node with an opaque suffix. Links use existing RELATED_TO validation for authorized goals, projects, tasks, milestones, skills, objectives, strategy nodes, represented experiments and eligible active memories. No journal prose is copied into labels, AI requests or the Command Center. Feedback is never parsed as instructions. Deletion removes the graph representation, edges and derived candidate. The journal exposes current and historical criteria separately.

## Checkpoint 11B

Added lifeJournal, Journal page, navigation, proxy protection, routes, graph contract, memory lifecycle guards, common UI and journal tests. Synthetic scenarios verified draft editing, confirmation, stale-version refusal, criterion evaluation, revision, embedded history, private text exclusion, explicit candidate nomination, archive and deletion. Direct owner-role and second-user checks covered the new table and API. A manual observation is a user statement. Submitted history is not independently certified. The next checkpoint was 11C, strategy aggregation, archival and regression verification.
