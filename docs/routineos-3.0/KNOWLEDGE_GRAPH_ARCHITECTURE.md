# M17 · Personal knowledge graph

The graph is relational. A KnowledgeNode carries stable ID, owner, classification, type, display label, origin, optional canonical reference, provenance, state, creation/update timestamps and version. A memory node additionally carries the evidence envelope. A KnowledgeEdge has an ID, owner, classification, endpoints, relation type, basis supplied by the user and creation time.

## Storage and integrity

Both endpoint foreign keys include userId and source. An edge cannot join different owners or classifications. Database uniqueness prevents replay of an identical link. The service normalizes symmetric endpoints, validates kinds, ownership, proof and state, and performs bounded cycle checks before committing under the per-owner lock. A validation preview is advisory. Connect repeats it. For corrections, remove the link and create the reviewed replacement. Graph proof text is a user assertion, never an inference training signal.

Deleting a node removes incident edges via the database. Removing a representation leaves the canonical goal, daily plan or experiment intact. Source deletion removes its dependent representation and edges. Source changes retire cached labels and evidence. Re-link a changed canonical entity after removing its stale representation. The source picker bounds the index to 40 goals, 40 evaluated trials, the latest 30 plans and 30 applied proposal candidates. Tasks are keyed by plan and block position with conservative invalidation on any plan edit.

## Queries and display

[Repository](../../src/lib/knowledge.ts) performs breadth-first traversal with a visited set. Limits are 1–4 hops, 1–40 nodes (24 default) and 120 returned links. Each hop reads at most 121 edges including an overflow sentinel. Results are deterministic by ID within a hop. The uncentered search returns a recent page with optional type and label filters. A centered view reads neighbors, incoming goal actions or outgoing dependencies. Links between the selected nodes are included only under the same owner, class and selected relation family. Limit signals invite refinement. Graph size is independent of the maximum displayed neighborhood.

[Explorer](../../src/app/memory/Explorer.tsx) renders an SVG edge layer and accessible HTML buttons. Selection changes the center. Pan, scroll, zoom and the keyboard list share the same data. Never fabricate graph contents for an empty account. The design uses no vector or separate graph database, WebGL or additional client package. See [registry](GRAPH_RELATIONSHIP_REGISTRY.md) and [goal tracing](GOAL_TO_ACTION_GRAPH.md).
