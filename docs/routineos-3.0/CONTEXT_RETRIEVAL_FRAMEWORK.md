# Approved context selection

Call GET /api/intelligence/memory?view=context with workspace review, planner or simulation and an optional day and graph root id. The root may be a goal or task. The selection uses the same bounded traversal and ownership checks as the graph. The private [repository](../../src/lib/knowledge.ts) exposes the same interface to server code.

## Exclusions and ranking

An account must opt into use. Start with the current account and source only. Require ACTIVE, confirmed, unexpired, applicable, non-conflicting evidence with a fingerprint. Review may include acknowledged observations and personal knowledge. Planner accepts only approved explicit preferences, constraints and supported experiment strategies. Simulation takes only study-block minutes or personal reserves. The date and the scope must agree. With a root, general planning settings may apply across goals. Other evidence must be in the neighborhood.

Eligible items start at two points for approval and current evidence. Add four for graph proximity, two for a matching restricted day type, one for verification within 30 days and one for a linked source. Sort by descending total and stable ID. Return at most eight, with reasons, classification, category, scope, applicability period, revision, minimal evidence reference and limitation. These are sorting weights only. They have no probabilistic interpretation. No provider receives the result.

## Scheduling boundary

My Day can request a preview for today through six days ahead. Earlier or later is a soft clock preference. Personal reserves can only raise the draft minimum. Block length and supported strategy offer a study task for review. If timing or fit is impossible the existing optimizer can abstain. A pending proposal stores a version binding and uses the normal explicit approval workflow. Changes in source, memory, controls or approval eligibility invalidate use. Requests start from the saved day, independently of unsaved planner overrides.

Simulation Studio provides an explicit copy into a what-if draft. It re-reads approved context, checks the full horizon and never lowers a protected personal reserve. Copied numbers become editable user inputs. A later independent saved scenario is not live-linked to the memory. Neither path writes a daily plan without Phase 7 approval.
