import { useState, useEffect, useRef } from "react";
import { Panel, SectionHeader } from "@/components/ui/Workspace";
import { memoryApi } from "@/components/ui/Memory";
import {
  kinds,
  relations,
  compatible,
  type Action,
  type Relation,
  type Source,
  type Network,
  type ContextItem,
} from "@/lib/memoryContract";
const editable = [
  "Goal",
  "Skill",
  "Project",
  "Milestone",
  "Task",
  "Resource",
  "Strategy",
] as const;
type Choice = (typeof editable)[number];
export function MapView({
  graph,
  id,
  pick,
}: {
  graph: Network;
  id: string;
  pick: (x: string) => void;
}) {
  const [zoom, size] = useState(1);
  const drag = useRef<number[] | null>(null);
  const n = graph.nodes.length;
  const chain: string[] = [];
  if (
    n <= 4 &&
    graph.edges.length === n - 1 &&
    graph.edges.every(
      (e) => e.relation === "PART_OF" || e.relation === "CONTRIBUTES_TO",
    )
  ) {
    const root = graph.nodes.find(
      (x) => !graph.edges.some((e) => e.fromId === x.id),
    );
    if (root) {
      chain.push(root.id);
      for (let i = 1; i < n; i++) {
        const children = graph.edges.filter((e) => e.toId === chain[i - 1]);
        if (children.length !== 1) break;
        chain.push(children[0].fromId);
      }
    }
  }
  const linear = chain.length === n;
  const bands = Math.ceil(Math.max(0, n - 1) / 8),
    extent = linear ? 400 : 380 + bands * 290;
  const points = graph.nodes.map((x, i) => {
    if (linear)
      return {
        ...x,
        x: 200,
        y: 200 + (chain.indexOf(x.id) - (n - 1) / 2) * 100,
      };
    const first = Math.max(
      0,
      graph.nodes.findIndex((x) => x.id === id),
    );
    const j = ((i - first + n) % n) - 1,
      band = Math.floor(j / 8),
      r = j < 0 ? 0 : 215 + band * 147,
      angle =
        (2 * Math.PI * (j % 8)) / Math.min(8, n - 1 - band * 8) - Math.PI / 2;
    return {
      ...x,
      x: extent / 2 + r * Math.cos(angle),
      y: extent / 2 + r * Math.sin(angle),
    };
  });
  const pos = new Map(points.map((p) => [p.id, p]));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = box.current;
    if (!b) return;
    const center = () => {
      b.scrollLeft = (b.scrollWidth - b.clientWidth) / 2;
      b.scrollTop = (b.scrollHeight - b.clientHeight) / 2;
    };
    center();
    const observer = new ResizeObserver(center);
    observer.observe(b);
    return () => observer.disconnect();
  }, [zoom, n, id]);
  return (
    <>
      <div className="km-row km-between">
        <small>Drag to pan · select a node</small>
        <div className="km-row">
          <button
            aria-label="Zoom out"
            onClick={() => size(Math.max(0.5, zoom - 0.25))}
          >
            −
          </button>
          <button onClick={() => size(1)}>{zoom * 100}%</button>
          <button
            aria-label="Zoom in"
            onClick={() => size(Math.min(2, zoom + 0.25))}
          >
            +
          </button>
        </div>
      </div>
      <div
        className={linear ? "km-map km-chain" : "km-map"}
        ref={box}
        onPointerDown={(e) => {
          if (
            e.pointerType !== "mouse" ||
            (e.target as Element).closest("button")
          )
            return;
          const b = e.currentTarget;
          b.setPointerCapture(e.pointerId);
          drag.current = [e.clientX + b.scrollLeft, e.clientY + b.scrollTop];
        }}
        onPointerMove={(e) => {
          if (drag.current && e.buttons) {
            e.currentTarget.scrollLeft = drag.current[0] - e.clientX;
            e.currentTarget.scrollTop = drag.current[1] - e.clientY;
          }
        }}
        onLostPointerCapture={() => (drag.current = null)}
      >
        <div
          style={{
            width: extent * zoom,
            height: extent * zoom,
            position: "relative",
            margin: "auto",
          }}
        >
          <svg
            width="100%"
            height="100%"
            viewBox={"0 0 " + extent + " " + extent}
            aria-hidden
          >
            <defs>
              <marker
                id="km-arrow"
                orient="auto"
                markerWidth="9"
                markerHeight="9"
                refX="4"
                refY="4"
              >
                <path d="M0 0 L8 4 L0 8 Z" fill="var(--os-intel)" />
              </marker>
            </defs>
            {graph.edges.map((e) => {
              const a = pos.get(e.fromId)!,
                b = pos.get(e.toId)!;
              return (
                <polyline
                  key={e.id}
                  points={[
                    a.x,
                    a.y,
                    (a.x + b.x) / 2,
                    (a.y + b.y) / 2,
                    b.x,
                    b.y,
                  ].join(" ")}
                  stroke="var(--os-intel)"
                  opacity={e.fromId === id || e.toId === id ? 0.96 : 0.5}
                  strokeWidth="1.5"
                  fill="none"
                  markerMid={
                    e.relation === "RELATED_TO" ? undefined : "url(#km-arrow)"
                  }
                />
              );
            })}
          </svg>
          {linear &&
            graph.edges.map((e) => (
              <span
                className="km-relation"
                key={e.id}
                style={{
                  top: (pos.get(e.fromId)!.y - 50) * zoom,
                  left: (extent * zoom) / 2 + 13,
                  transform: "translateY(-50%) scale(" + zoom + ")",
                }}
              >
                {e.relation === "PART_OF" ? "Part of" : "Contributes"}
              </span>
            ))}
          {points.map((x) => (
            <button
              key={x.id}
              title={x.label}
              aria-pressed={id === x.id}
              onClick={() => pick(x.id)}
              style={{
                left: x.x * zoom,
                top: x.y * zoom,
                transform: "translate(-50%, -50%) scale(" + zoom + ")",
              }}
            >
              <small>{x.kind}</small>
              <b>{x.label}</b>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
export default function Explorer() {
  const [graph, set] = useState<Network>({
      nodes: [],
      edges: [],
      truncated: false,
    }),
    [active, pick] = useState(""),
    [busy, work] = useState(false),
    [message, note] = useState("");
  const [q, search] = useState(""),
    [kind, filter] = useState(""),
    [depth, hops] = useState(3),
    [name, type] = useState(""),
    [category, choose] = useState<Choice>("Goal"),
    [source, select] = useState(""),
    [sources, options] = useState<Source[]>([]);
  const [target, point] = useState(""),
    [rel, relation] = useState<Relation>("PART_OF"),
    [proof, explain] = useState("Defined by me"),
    [rename, edit] = useState(""),
    [list, display] = useState(false),
    [matches, find] = useState<Network["nodes"]>([]),
    [term, query] = useState(""),
    [context, show] = useState<ContextItem[]>([]);
  const { nodes, edges } = graph,
    m = nodes.find((x) => x.id === active);
  const label = (id: string) => nodes.find((x) => x.id === id)?.label;
  function focus(x: string) {
    pick(x);
    edit("");
    point("");
    show([]);
  }
  async function run(fn: () => Promise<void>) {
    work(true);
    note("");
    try {
      await fn();
    } catch (e) {
      note(e instanceof Error ? e.message : "Refresh and retry.");
    } finally {
      work(false);
    }
  }
  async function read(params = "", id = "") {
    const data: Network = await memoryApi(
      "?view=graph&depth=" + depth + params,
    );
    set(data);
    focus(data.nodes.some((x) => x.id === id) ? id : (data.nodes[0]?.id ?? ""));
  }
  useEffect(() => {
    let live = true;
    Promise.all([memoryApi("?view=graph"), memoryApi("?view=sources")])
      .then(([data, s]) => {
        if (live) {
          set(data);
          pick(data.nodes[0]?.id ?? "");
          options(s.items.filter((x: Source) => x.origin !== "recovery"));
        }
      })
      .catch(() => {
        if (live) note("Could not load the map.");
      });
    return () => {
      live = false;
    };
  }, []);
  function change(a: Action) {
    run(async () => {
      const d = await memoryApi("", a);
      if (a.action === "validate") {
        note("Valid connection. Save to add it.");
        return;
      }
      const next =
        a.action === "delete"
          ? ""
          : a.action === "node" || a.action === "link"
            ? d.id
            : active;
      type("");
      find([]);
      query("");
      search("");
      filter("");
      await read(a.action === "connect" ? "&id=" + next : "", next);
    });
  }
  const selected = sources[+source];
  const candidates = [
    ...nodes,
    ...matches.filter((x) => !nodes.some((y) => x.id === y.id)),
  ].filter((x) => x.id !== active);
  return (
    <fieldset disabled={busy} className="km-explorer">
      {message && (
        <p role="status" className="km-alert">
          {message}
        </p>
      )}
      <div className="km-stack">
        <Panel>
          <SectionHeader title="Knowledge graph">
            <button onClick={() => display(!list)}>
              {list ? "Map view" : "List view"}
            </button>
          </SectionHeader>
          <div className="km-row km-search">
            <input
              aria-label="Search nodes"
              placeholder="Search nodes"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label="Filter node type"
              value={kind}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="">All types</option>
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <button
              onClick={() =>
                run(() =>
                  read(
                    "&q=" +
                      encodeURIComponent(q) +
                      (kind ? "&kind=" + kind : ""),
                  ),
                )
              }
            >
              Search
            </button>
            <button
              onClick={() => {
                search("");
                filter("");
                run(() => read());
              }}
            >
              Reset
            </button>
          </div>
          <small>
            {nodes.length} nodes · {edges.length} links{" "}
            {graph.truncated &&
              "· Limited view. Narrow the search or expand a node."}
          </small>
          {!nodes.length ? (
            <div className="km-empty">
              <h3>No nodes in this view</h3>
              <p>
                Add a goal or link an existing record. Then create a project and
                connect it to the goal with PART_OF.
              </p>
            </div>
          ) : list ? (
            <div className="km-stack">
              {nodes.map((x) => (
                <button
                  key={x.id}
                  aria-pressed={x.id === active}
                  onClick={() => focus(x.id)}
                >
                  {x.kind} · {x.label}
                </button>
              ))}
            </div>
          ) : (
            <MapView graph={graph} id={active} pick={focus} />
          )}
          {m && (
            <>
              <div className="km-row">
                <label>
                  Depth
                  <select value={depth} onChange={(e) => hops(+e.target.value)}>
                    {[1, 2, 3, 4].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                {["all", "actions", "dependencies"].map((mode, i) => (
                  <button
                    key={mode}
                    onClick={() =>
                      run(() => read("&id=" + active + "&mode=" + mode, active))
                    }
                  >
                    {["Expand", "Goal actions", "Dependencies"][i]}
                  </button>
                ))}
              </div>
              <p>
                Goal actions follows incoming project and task links.
                Dependencies follows outgoing prerequisites.
              </p>
            </>
          )}
          <details open={list}>
            <summary>Relationships · {edges.length}</summary>
            {edges.map((e) => (
              <div key={e.id} className="km-stack km-link">
                <b>
                  {label(e.fromId)} · {e.relation} · {label(e.toId)}
                </b>
                <small>User-defined · {e.proof}</small>
                <button onClick={() => change({ action: "unlink", id: e.id })}>
                  Remove link
                </button>
              </div>
            ))}
          </details>
        </Panel>
      </div>
      <aside className="km-stack">
        <Panel>
          <SectionHeader title="Add a node" />
          <div className="km-pair">
            <label>
              Node type
              <select
                value={category}
                onChange={(e) => choose(e.target.value as Choice)}
              >
                {editable.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Name
              <input
                maxLength={160}
                value={name}
                onChange={(e) => type(e.target.value)}
              />
            </label>
          </div>
          <button
            className="km-go"
            disabled={!name.trim()}
            onClick={() =>
              change({ action: "node", kind: category, label: name })
            }
          >
            Create node
          </button>
          {sources.length > 0 && (
            <details>
              <summary>Link existing record</summary>
              <div className="km-stack">
                <select
                  aria-label="Existing record"
                  value={source}
                  onChange={(e) => select(e.target.value)}
                >
                  <option value="">Choose record</option>
                  {sources.map((x, i) => (
                    <option key={i} value={i}>
                      {x.origin} · {x.label}
                    </option>
                  ))}
                </select>
                <button
                  disabled={!source}
                  onClick={() => {
                    if (selected.origin !== "recovery")
                      change({
                        action: "link",
                        ref: selected.ref,
                        index: selected.index,
                        origin: selected.origin,
                      });
                  }}
                >
                  Link record
                </button>
              </div>
            </details>
          )}
        </Panel>
        {m && (
          <Panel key={m.id}>
            <small>
              {m.kind} · {m.origin} · {m.status} · {m.source}
            </small>
            <h3>{m.label}</h3>
            <details>
              <summary>Inspect evidence</summary>
              <p>
                {m.ref ?? "User-authored"} · {m.updatedAt.slice(0, 10)}
              </p>
              {m.data && (
                <p>
                  {m.data.method} · {m.data.result} · {m.data.limitation}
                </p>
              )}
              <button
                onClick={() =>
                  run(async () =>
                    show(
                      (
                        await memoryApi(
                          "?view=context&id=" + m.id + "&depth=" + depth,
                        )
                      ).items,
                    ),
                  )
                }
              >
                Find approved context
              </button>
              {context.map((x) => (
                <p key={x.id}>
                  {x.label} · {x.reasons.join(" · ")} · {x.limitation}
                </p>
              ))}
            </details>
            {m.state === "ACTIVE" && (
              <>
                <label>
                  Relationship
                  <select
                    value={rel}
                    onChange={(e) => {
                      relation(e.target.value as Relation);
                      point("");
                    }}
                  >
                    {relations.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <div className="km-row km-search">
                  <input
                    aria-label="Find target"
                    value={term}
                    placeholder="Find another node"
                    onChange={(e) => query(e.target.value)}
                  />
                  <button
                    onClick={() =>
                      run(async () =>
                        find(
                          (
                            await memoryApi(
                              "?view=graph&q=" + encodeURIComponent(term),
                            )
                          ).nodes,
                        ),
                      )
                    }
                  >
                    Find
                  </button>
                </div>
                <label>
                  Target node
                  <select
                    value={target}
                    onChange={(e) => point(e.target.value)}
                  >
                    <option value="">Choose target</option>
                    {candidates
                      .filter((x) => compatible(m.kind, x.kind, rel))
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.kind} · {x.label}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Basis for link
                  <input
                    value={proof}
                    maxLength={160}
                    onChange={(e) => explain(e.target.value)}
                  />
                </label>
                <div className="km-row">
                  {(["validate", "connect"] as const).map((action) => (
                    <button
                      disabled={!target || !proof.trim()}
                      key={action}
                      onClick={() =>
                        change({
                          action,
                          fromId: m.id,
                          toId: target,
                          relation: rel,
                          proof,
                        })
                      }
                    >
                      {action === "validate" ? "Validate" : "Connect"}
                    </button>
                  ))}
                </div>
              </>
            )}
            {m.kind !== "Memory" && (
              <details>
                <summary>Edit node</summary>
                <div className="km-stack">
                  {m.origin === "author" && (
                    <>
                      <label>
                        New name
                        <input
                          value={rename}
                          onChange={(e) => edit(e.target.value)}
                        />
                      </label>
                      <button
                        disabled={!rename.trim()}
                        onClick={() =>
                          change({
                            action: "rename",
                            id: m.id,
                            version: m.version,
                            label: rename,
                          })
                        }
                      >
                        Rename
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => {
                      if (
                        confirm(
                          "Remove this node and its links? The original record stays.",
                        )
                      )
                        change({
                          action: "delete",
                          id: m.id,
                          version: m.version,
                        });
                    }}
                  >
                    Delete node
                  </button>
                </div>
              </details>
            )}
          </Panel>
        )}
      </aside>
    </fieldset>
  );
}
