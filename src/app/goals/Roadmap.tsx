import { useState, useEffect } from "react";
import { MapView } from "../memory/Explorer";
import { memoryApi } from "@/components/ui/Memory";
import { compatible, type Source, type Relation } from "@/lib/memoryContract";
import { templates } from "@/lib/learningContract";
import { fieldValues, type Props } from "./Studio";
export function Starter({ save }: Pick<Props, "save">) {
  const [idx, set] = useState(0);
  return (
    <form
      className="ls-card"
      onSubmit={(e) => {
        const values = fieldValues(e);
        void save({ action: "starter", ...values });
      }}
    >
      <h3>Start with a roadmap</h3>
      <p>
        Edit this suggestion before adding it. Both objectives start without
        evidence.
      </p>
      <label>
        Starter template
        <select value={idx} onChange={(e) => set(+e.target.value)}>
          {templates.map((x, i) => (
            <option key={i} value={i}>
              {x[0]}
            </option>
          ))}
        </select>
      </label>
      <div className="ls-pair" key={idx}>
        {["goal", "skill", "first", "second"].map((name, i) => (
          <label key={name}>
            {
              [
                "Learning goal",
                "Skill",
                "First · assessment ≥ 80%",
                "Next · practical evidence",
              ][i]
            }
            <input
              name={name}
              required
              maxLength={100}
              defaultValue={templates[idx][i]}
            />
          </label>
        ))}
      </div>
      <p>The practical objective requires the first one.</p>
      <button className="primary">Add roadmap</button>
    </form>
  );
}
export function Roadmap(props: Props) {
  const { d, id, choose, go, save } = props;
  const { nodes, edges } = d.network;
  const [selected, pick] = useState(id),
    [sources, list] = useState<Source[]>([]),
    [criterion, change] = useState("test");
  useEffect(() => {
    memoryApi("?view=sources")
      .then((x) =>
        list(
          x.items.filter((s: Source) => ["goal", "task"].includes(s.origin)),
        ),
      )
      .catch(() => {});
  }, []);
  const n =
    nodes.find((x) => x.id === selected) ??
    nodes.find((x) => x.id === id) ??
    nodes[0];
  const row = d.rows.find((x) => x.id === n?.id);
  const label = (id: string) => nodes.find((x) => x.id === id)?.label;
  const links = edges.filter((e) => e.fromId === n?.id || e.toId === n?.id);
  const nearby = new Set(
    [n?.id, ...links.flatMap((x) => [x.fromId, x.toId])].slice(0, 18),
  );
  const graph = {
    nodes: nodes.filter((x) => nearby.has(x.id)),
    edges: edges.filter((x) => nearby.has(x.fromId) && nearby.has(x.toId)),
    truncated: nearby.size < links.length,
  };
  const select = (id: string) => {
    pick(id);
    if (d.rules[id]) choose(id);
  };
  const parents = nodes.filter((x) =>
    compatible("Objective", x.kind, "PART_OF"),
  );
  return (
    <div className="ls-stack">
      <div className="ls-line">
        <h3>Explore your roadmap</h3>
        <span>
          {nodes.length} nodes · {edges.length} links
        </span>
      </div>
      {n && (
        <div className="ls-grid">
          <div className="ls-card km">
            <label>
              Inspect a node
              <select value={n.id} onChange={(e) => select(e.target.value)}>
                {nodes.map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.kind} · {x.label}
                  </option>
                ))}
              </select>
            </label>
            <MapView graph={graph} id={n.id} pick={select} />
            <p>
              Map shows up to 18 nearby nodes. Use the relationship list for
              every direct link.
            </p>
          </div>
          <div className="ls-card">
            <small>{n.kind}</small>
            <h3>{n.label}</h3>
            {row && (
              <>
                <p>
                  {row.blocked.length
                    ? "Waiting for " + row.blocked.join(", ")
                    : "Available"}{" "}
                  · {row.state} · {row.assessed} scored attempts
                </p>
                <button onClick={() => go("Evidence")}>View evidence</button>
              </>
            )}
            <h4>Relationship list</h4>
            {!links.length && <p>Choose a link below to connect this node.</p>}
            {links.map((e) => (
              <div key={e.id} className="ls-item">
                <button
                  onClick={() => select(e.fromId === n.id ? e.toId : e.fromId)}
                >
                  {label(e.fromId)} →{" "}
                  {e.relation.replaceAll("_", " ").toLowerCase()} →{" "}
                  {label(e.toId)}
                </button>
                {!(
                  e.relation === "PART_OF" &&
                  nodes.find((x) => x.id === e.fromId)?.kind === "Assessment"
                ) && (
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          "Remove this link? This may change availability.",
                        )
                      )
                        void save({ action: "unlink", id: e.id }, true);
                    }}
                  >
                    Unlink
                  </button>
                )}
              </div>
            ))}
            <form
              key={n.id}
              onSubmit={(e) => {
                const x = fieldValues(e);
                const [fromId, relation, toId] = x.edge.split("|");
                void save(
                  {
                    action: "connect",
                    fromId,
                    toId,
                    relation,
                    proof: "Chosen in Learning Studio",
                  },
                  true,
                );
              }}
            >
              <label>
                Add relationship
                <select name="edge" required>
                  <option value="">Choose direction and destination</option>
                  {nodes
                    .filter((x) => x.id !== n.id)
                    .flatMap((x) =>
                      (
                        [
                          "PART_OF",
                          "REQUIRES",
                          "DEPENDS_ON",
                          "RELATED_TO",
                        ] as Relation[]
                      ).flatMap((r) =>
                        [
                          [n, x],
                          [x, n],
                        ]
                          .filter(
                            ([a, b], i) =>
                              compatible(a.kind, b.kind, r) &&
                              !(r === "PART_OF" && a.kind === "Assessment") &&
                              !(r === "RELATED_TO" && i),
                          )
                          .map(([a, b]) => {
                            const key = [a.id, r, b.id].join("|");
                            return (
                              <option value={key} key={key}>
                                {a.label} →{" "}
                                {r.replaceAll("_", " ").toLowerCase()} →{" "}
                                {b.label}
                              </option>
                            );
                          }),
                      ),
                    )}
                </select>
              </label>
              <p>
                Use Requires for prerequisites and Related to for context. Link
                tasks as part of an objective.
              </p>
              <button>Connect nodes</button>
            </form>
          </div>
        </div>
      )}
      <div className="ls-pair">
        <div className="ls-card">
          <form
            onSubmit={async (e) => {
              const f = e.currentTarget,
                r = await save({ action: "node", ...fieldValues(e) }, true);
              if (r) {
                pick(r.id);
                f.reset();
              }
            }}
          >
            <h3>Add to the graph</h3>
            <label>
              Type
              <select name="kind">
                {[
                  "Goal",
                  "Skill",
                  "Milestone",
                  "Project",
                  "Task",
                  "Resource",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Name or resource address
              <input name="label" required maxLength={160} />
            </label>
            <button>Create node</button>
          </form>
          <p>
            Connect a skill to another skill with Part of to create a subskill.
            Reuse an existing project from the node selector.
          </p>
          {sources.length > 0 && (
            <form
              onSubmit={async (e) => {
                const { origin, ref, index } = sources[+fieldValues(e).which];
                const r = await save(
                  { action: "link", origin, ref, index },
                  true,
                );
                if (r) pick(r.id);
              }}
            >
              <label>
                Existing goal or planner task
                <select name="which">
                  {sources.map((x, i) => (
                    <option key={i} value={i}>
                      {x.label}
                    </option>
                  ))}
                </select>
              </label>
              <button>Link existing record</button>
            </form>
          )}
        </div>
        {!!parents.length && (
          <form
            className="ls-card"
            onSubmit={async (e) => {
              const v = fieldValues(e),
                r = await save({
                  action: "objective",
                  parent: v.parent,
                  title: v.title,
                  rules: {
                    criterion,
                    priority: +v.priority,
                    minutes: +v.minutes,
                    deadline: v.deadline || null,
                    threshold: +v.threshold || 80,
                    minimum: +v.minimum || 1,
                  },
                });
              if (r) select(r.id);
            }}
          >
            <h3>Define an objective</h3>
            <label>
              Part of
              <select key={n?.id} name="parent" defaultValue={n?.id}>
                {parents.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Objective
              <input required name="title" maxLength={100} />
            </label>
            <label>
              Completion rule
              <select
                value={criterion}
                onChange={(e) => change(e.target.value)}
              >
                <option value="test">Scored assessment</option>
                <option value="practical">Practical evidence</option>
                <option value="milestone">User-confirmed milestone</option>
              </select>
            </label>
            {criterion === "test" && (
              <div className="ls-pair">
                <label>
                  Threshold %
                  <input
                    required
                    type="number"
                    min={1}
                    max={100}
                    name="threshold"
                    defaultValue={80}
                  />
                </label>
                <label>
                  Consecutive passes
                  <input
                    required
                    type="number"
                    min={1}
                    max={10}
                    name="minimum"
                    defaultValue={1}
                  />
                </label>
              </div>
            )}
            <div className="ls-pair">
              <label>
                Priority · 5 high
                <input
                  required
                  type="number"
                  min={1}
                  max={5}
                  name="priority"
                  defaultValue={3}
                />
              </label>
              <label>
                Minutes
                <input
                  required
                  type="number"
                  min={1}
                  max={240}
                  name="minutes"
                  defaultValue={25}
                />
              </label>
            </div>
            <label>
              Deadline
              <input name="deadline" type="date" />
            </label>
            <button className="primary">Add objective</button>
          </form>
        )}
      </div>
      <Starter save={save} />
    </div>
  );
}
