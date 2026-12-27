"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Network,
  Layers,
  Plus,
  ScanLine,
  Settings2,
  RefreshCw,
} from "lucide-react";
import { Workspace, Panel, SectionHeader } from "@/components/ui/Workspace";
import { memoryApi } from "@/components/ui/Memory";
import {
  topics,
  scopes,
  plannable,
  type Action,
  type Scope,
  type Source,
  type Library,
  type Input,
  type RecordView,
} from "@/lib/memoryContract";
import Explorer from "./Explorer";
import "./memory.css";
type Send = (a: Action) => Promise<boolean>;
const readable = (s: string) => s.replaceAll("_", " ").toLowerCase();
function ScopeField({ value, set }: { value: Scope; set: (s: Scope) => void }) {
  return (
    <label>
      Applies on
      <select value={value} onChange={(e) => set(e.target.value as Scope)}>
        {scopes.map((x) => (
          <option key={x} value={x}>
            {x === "all" ? "All days" : x}
          </option>
        ))}
      </select>
    </label>
  );
}
function Form({
  send,
  item,
  close,
}: {
  send: Send;
  item?: RecordView;
  close: () => void;
}) {
  const d = item?.data;
  const [draft, set] = useState<Input>({
    topic: (d?.topic as Input["topic"]) ?? "Study window",
    value: d?.value ?? "early",
    context: d?.context ?? "all",
    days: 30,
  });
  const { topic, value, context, days } = draft;
  const numeric = ["Study block", "Personal reserve"].includes(topic);
  return (
    <div className="km-stack">
      <h3>{item ? "Correct entry" : "New memory"}</h3>
      <label>
        Category
        <select
          disabled={!!item}
          value={topic}
          onChange={(e) => {
            const t = e.target.value as Input["topic"];
            set({
              ...draft,
              topic: t,
              value:
                t === "Study window"
                  ? "early"
                  : t === "Study block"
                    ? "25"
                    : t === "Personal reserve"
                      ? "60"
                      : "",
            });
          }}
        >
          {topics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      {topic === "Study window" ? (
        <label>
          Preferred time
          <select
            value={value}
            onChange={(e) => set({ ...draft, value: e.target.value })}
          >
            <option value="early">Earlier</option>
            <option value="late">Later</option>
          </select>
        </label>
      ) : (
        <label>
          {numeric ? "Minutes" : "Statement"}
          <input
            type={numeric ? "number" : "text"}
            value={value}
            maxLength={160}
            onChange={(e) => set({ ...draft, value: e.target.value })}
          />
        </label>
      )}
      <div className="km-pair">
        <ScopeField
          value={context}
          set={(context) => set({ ...draft, context })}
        />
        <label>
          Valid days
          <input
            type="number"
            min={1}
            max={365}
            value={days || ""}
            onChange={(e) => set({ ...draft, days: +e.target.value })}
          />
        </label>
      </div>
      <small>
        Saving creates a proposal. Changes require fresh confirmation.
      </small>
      <div className="km-row">
        <button
          className="km-go"
          disabled={!value.trim() || days < 1 || days > 365}
          onClick={async () => {
            if (
              await send(
                item
                  ? {
                      action: "edit",
                      id: item.id,
                      version: item.version,
                      input: draft,
                    }
                  : { action: "write", input: draft },
              )
            )
              close();
          }}
        >
          Save for review
        </button>
        <button onClick={close}>Close</button>
      </div>
    </div>
  );
}
function Card({
  item: m,
  lib,
  send,
}: {
  item: RecordView;
  lib: Library;
  send: Send;
}) {
  const { id, state, status, data: d, origin, ref, version } = m;
  const [editing, edit] = useState(false),
    [minutes, set] = useState(""),
    [context, scope] = useState<Scope>(d?.context ?? "all");
  const base = { id, version },
    on = lib.controls.collection;
  const act = (
    action: "confirm" | "activate" | "disable" | "reject" | "reopen" | "delete",
  ) => send({ ...base, action });
  const usable = !!d && plannable(d),
    limited = origin === "experiment" && !usable;
  const decisions = lib.decisions.filter((x) => x.id === id);
  return (
    <article className="km-card km-stack" data-status={status}>
      <div className="km-between km-row">
        <small>
          {d?.category ?? origin} · v{version}
        </small>
        <span className="km-chip">{readable(status)}</span>
      </div>
      <h3>{m.label}</h3>
      {status === "STALE" ? (
        <p>
          Expired or changed at source. Excluded from context. Delete or revisit
          the source.
        </p>
      ) : (
        d && (
          <>
            <p>
              {d.context === "all" ? "All days" : d.context} · through{" "}
              {d.expires} UTC
              <br />
              {status === "ACTIVE" && lib.controls.use
                ? usable
                  ? "Available for optional planner review"
                  : "Review context only"
                : "Excluded from planning"}
            </p>
            {limited && (
              <p>This result can be acknowledged. It cannot be adopted.</p>
            )}
            {status === "CONFLICTED" && (
              <div className="km-alert">
                <b>Overlapping preferences</b>
                {m.conflicts.map((k) => (
                  <div key={k}>
                    <p>{lib.items.find((x) => x.id === k)?.label}</p>
                    <button
                      onClick={() =>
                        send({ ...base, action: "supersede", keep: k })
                      }
                    >
                      Keep that entry and retire this one
                    </button>
                  </div>
                ))}
                <p>Or assign different days to retain both.</p>
              </div>
            )}
            {editing ? (
              <Form send={send} item={m} close={() => edit(false)} />
            ) : (
              <div className="km-row">
                {state === "PROPOSED" && (
                  <>
                    <button
                      className="km-go"
                      disabled={!on}
                      onClick={() => act("confirm")}
                    >
                      Confirm record
                    </button>
                    <button onClick={() => act("reject")}>Reject</button>
                  </>
                )}
                {status === "USER_CONFIRMED" && !limited && (
                  <button
                    className="km-go"
                    disabled={!on}
                    onClick={() => act("activate")}
                  >
                    {usable ? "Approve for planning" : "Activate for review"}
                  </button>
                )}
                {["DISABLED", "REJECTED"].includes(state) && (
                  <button disabled={!on} onClick={() => act("reopen")}>
                    Reconsider
                  </button>
                )}
                {["USER_CONFIRMED", "ACTIVE", "PROPOSED"].includes(state) && (
                  <button onClick={() => act("disable")}>Disable</button>
                )}
                {origin === "author" && on && (
                  <button onClick={() => edit(true)}>Edit</button>
                )}
              </div>
            )}
            <details>
              <summary>Evidence &amp; history</summary>
              <div className="km-stack">
                <p>
                  {m.source} · {origin} · {d.algorithm}
                  <br />
                  {d.method} · {d.result}
                  <br />
                  {d.start} – {d.end} · n = {d.n}
                  <br />
                  Last verified {d.verified.slice(0, 16)} UTC
                  <br />
                  {d.confirmed && "Confirmed " + d.confirmed.slice(0, 10)}
                </p>
                <p>{d.limitation}</p>
                {d.details && (
                  <dl>
                    {Object.entries(d.details).map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v ?? "Unavailable"}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                <small>
                  {d.refs?.join(" · ")} {ref} · {d.fingerprint.slice(0, 14)}
                </small>
                {origin !== "author" && (
                  <Link
                    href={
                      origin === "experiment"
                        ? "/experiments?trial=" + ref
                        : origin === "goal"
                          ? "/goals"
                          : origin === "twin"
                            ? "/digital-twin"
                            : "/planner?optimize=1"
                    }
                  >
                    Inspect original source →
                  </Link>
                )}
                {d.events.map((x, i) => (
                  <small key={i}>
                    v{x.version} · {x.at.slice(0, 10)} · {x.event}{" "}
                    {x.minutes !== undefined && x.minutes + " min"}
                  </small>
                ))}
                {decisions.map((x) => (
                  <small key={x.proposal}>
                    {x.at.slice(0, 10)} · Proposal {x.state} ·{" "}
                    {x.proposal.slice(-8)}
                  </small>
                ))}
              </div>
            </details>
            {on && ["ACTIVE", "USER_CONFIRMED", "PROPOSED"].includes(state) && (
              <details open={status === "CONFLICTED"}>
                <summary>Change applicability</summary>
                <div className="km-stack">
                  <ScopeField value={context} set={scope} />
                  <button
                    disabled={context === d.context}
                    onClick={() => send({ ...base, action: "scope", context })}
                  >
                    Revise and review
                  </button>
                </div>
              </details>
            )}
            {on && status === "ACTIVE" && usable && (
              <details>
                <summary>Report follow-through</summary>
                <div className="km-stack">
                  <p>
                    Feedback is a self-report. It never increases an
                    effectiveness score.
                  </p>
                  <div className="km-row">
                    {(["followed", "not followed", "correction"] as const).map(
                      (event) => (
                        <button
                          key={event}
                          onClick={() =>
                            send({ ...base, action: "feedback", event })
                          }
                        >
                          {event}
                        </button>
                      ),
                    )}
                  </div>
                  <label>
                    Observed study minutes
                    <input
                      type="number"
                      value={minutes}
                      onChange={(e) => set(e.target.value)}
                    />
                  </label>
                  <button
                    disabled={!minutes}
                    onClick={() =>
                      send({
                        ...base,
                        action: "feedback",
                        event: "outcome",
                        minutes: +minutes,
                      })
                    }
                  >
                    Record outcome
                  </button>
                </div>
              </details>
            )}
          </>
        )
      )}
      <div className="km-between km-row">
        <small>Added {m.createdAt.slice(0, 10)}</small>
        <button
          className="km-plain"
          onClick={() => {
            if (
              confirm(
                "Delete this memory, its feedback and graph links? Independent logs and plans stay in place.",
              )
            )
              act("delete");
          }}
        >
          Delete
        </button>
      </div>
    </article>
  );
}
function Art() {
  const pts = [
    [44, 92],
    [86, 29],
    [94, 142],
    [132, 86],
    [173, 18],
    [189, 129],
    [230, 67],
    [264, 153],
    [296, 25],
    [327, 104],
    [362, 54],
    [365, 154],
  ];
  const links = [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 3],
    [1, 4],
    [2, 3],
    [2, 5],
    [3, 4],
    [3, 5],
    [3, 6],
    [4, 6],
    [5, 6],
    [5, 7],
    [6, 7],
    [6, 8],
    [6, 9],
    [7, 9],
    [7, 11],
    [8, 9],
    [8, 10],
    [9, 10],
    [9, 11],
    [10, 11],
  ];
  return (
    <svg aria-hidden className="km-art" viewBox="0 0 400 176">
      <defs>
        <linearGradient id="neural">
          <stop stopColor="#42e6f9" />
          <stop offset=".6" stopColor="#af88ff" />
          <stop offset="1" stopColor="#fa7ac6" />
        </linearGradient>
      </defs>
      {links.map(([i, j]) => (
        <line
          key={i + "-" + j}
          x1={pts[i][0]}
          y1={pts[i][1]}
          x2={pts[j][0]}
          y2={pts[j][1]}
          stroke="url(#neural)"
          opacity=".64"
        />
      ))}
      {pts.map(([x, y], i) => (
        <g key={x} fill={i < 4 ? "#42e6f9" : i < 9 ? "#b795ff" : "#ff92d5"}>
          <circle cx={x} cy={y} r={i === 6 ? 27 : 12} opacity=".16" />
          <circle cx={x} cy={y} r={i === 6 ? 11 : 5} />
          <circle cx={x - 1} cy={y - 2} r="2" fill="white" />
        </g>
      ))}
    </svg>
  );
}
const tabs = ["Library", "Knowledge graph", "Controls"];
export default function Memory() {
  const [lib, set] = useState<Library>(),
    [tab, go] = useState(0),
    [filter, pick] = useState("All"),
    [busy, work] = useState(false),
    [error, fail] = useState(""),
    [form, open] = useState(false),
    [options, list] = useState<Source[]>([]),
    [trial, select] = useState("");
  async function load() {
    const data: Library = await memoryApi();
    set(data);
    if (data.controls.collection) {
      const s = await memoryApi("?view=sources");
      list(s.items.filter((x: Source) => x.origin !== "task"));
    } else list([]);
  }
  useEffect(() => {
    const t = setTimeout(() => {
      select(new URLSearchParams(location.search).get("trial") ?? "");
      load().catch(() =>
        fail("Could not load your library. Refresh to retry."),
      );
    }, 0);
    return () => clearTimeout(t);
  }, []);
  async function send(action?: Action) {
    work(true);
    fail("");
    try {
      if (action) await memoryApi("", action);
      await load();
      if (action && action.action !== "controls") {
        pick("All");
        select("");
      }
      return true;
    } catch (e) {
      fail(e instanceof Error ? e.message : "Please refresh.");
      return false;
    } finally {
      work(false);
    }
  }
  const controls = lib?.controls;
  const matches = (x: RecordView, f: string) =>
    f === "All" ||
    (f === "Review" && ["PROPOSED", "USER_CONFIRMED"].includes(x.status)) ||
    (f === "Active" && x.status === "ACTIVE") ||
    (f === "Attention" && ["CONFLICTED", "STALE"].includes(x.status)) ||
    (f === "Constraints" && x.data?.category === "Constraint") ||
    (f === "Insights" && ["experiment", "twin", "recovery"].includes(x.origin));
  const visible = lib?.items.filter((x) => matches(x, filter));
  return (
    <Workspace className="km">
      <header className="km-hero">
        <Art />
        <span className="os-kicker">
          Personal intelligence · {lib?.source ?? "Private"}
        </span>
        <h1>Memory and Knowledge</h1>
        <p>Decide what to keep and when to use it.</p>
        <div className="km-row">
          <span className="km-chip">
            {controls?.use ? "Context enabled" : "Context off"}
          </span>
          <span>{lib?.items.length ?? 0} memories</span>
        </div>
      </header>
      <nav className="km-row" aria-label="Memory views">
        {tabs.map((t, i) => {
          const Icon = [Layers, Network, Settings2][i];
          return (
            <button
              key={t}
              aria-pressed={tab === i}
              onClick={() => {
                go(i);
                fail("");
              }}
            >
              <Icon size={16} />
              {t}
            </button>
          );
        })}
        <button aria-label="Refresh library" onClick={() => send()}>
          <RefreshCw size={16} />
        </button>
      </nav>
      {error && (
        <p role="alert" className="km-alert">
          {error}
        </p>
      )}
      {busy && <p role="status">Checking records…</p>}
      {!lib && !error && <p>Opening your library…</p>}
      {lib && controls && (
        <fieldset disabled={busy}>
          {tab === 1 ? (
            <Explorer />
          ) : tab === 2 ? (
            <Panel>
              <SectionHeader title="Privacy controls" icon={ShieldCheck} />
              <p>
                Collection allows deliberate saves and suggestions you request.
                Turning it off also switches off context. Your existing records
                stay available to review or delete.
              </p>
              <label className="km-check">
                <input
                  type="checkbox"
                  checked={controls.collection}
                  onChange={(e) =>
                    send({
                      action: "controls",
                      collection: e.target.checked,
                      use: false,
                      version: controls.version,
                    })
                  }
                />
                Allow memory collection
              </label>
              <label className="km-check">
                <input
                  type="checkbox"
                  checked={controls.use}
                  disabled={!controls.collection}
                  onChange={(e) =>
                    send({
                      action: "controls",
                      collection: true,
                      use: e.target.checked,
                      version: controls.version,
                    })
                  }
                />
                Allow approved context
              </label>
              <p>
                Planning and simulation offer individual choices. No automatic
                changes or external AI calls. Turning off use invalidates
                pending memory proposals. Existing plans and copied drafts
                remain independent.
              </p>
              <p>
                Graph edits are separate, explicit actions. Deleting a graph
                link leaves the underlying record intact.
              </p>
            </Panel>
          ) : (
            <>
              {!controls.collection && (
                <Panel>
                  <SectionHeader
                    title="You decide what stays"
                    icon={ShieldCheck}
                  />
                  <p>
                    Collection is off. Enable it to add a preference or review a
                    finding from your records. Planning access is a separate
                    choice.
                  </p>
                  <button className="km-go" onClick={() => go(2)}>
                    Manage controls
                  </button>
                </Panel>
              )}
              {trial && (
                <p>
                  Trial selected · enable collection to propose the finding for
                  review.
                </p>
              )}
              <div className="km-layout">
                <div className="km-stack">
                  <div className="km-row">
                    {[
                      "All",
                      "Review",
                      "Active",
                      "Attention",
                      "Constraints",
                      "Insights",
                    ].map((f) => (
                      <button
                        key={f}
                        aria-pressed={filter === f}
                        onClick={() => pick(f)}
                      >
                        {f} · {lib.items.filter((x) => matches(x, f)).length}
                      </button>
                    ))}
                  </div>
                  {visible?.length ? (
                    visible.map((m) => (
                      <Card
                        key={m.id + m.version}
                        item={m}
                        lib={lib}
                        send={send}
                      />
                    ))
                  ) : (
                    <Panel>
                      <SectionHeader
                        title={
                          filter === "All"
                            ? "Your library is empty"
                            : "No matches"
                        }
                      />
                      <p>
                        {filter === "All"
                          ? "Start with a study preference or build a goal map. Nothing is inferred from an empty library."
                          : "Choose another filter to see more records."}
                      </p>
                      <button onClick={() => go(1)}>Explore the graph</button>
                    </Panel>
                  )}
                </div>
                <aside className="km-stack">
                  {controls.collection && (
                    <Panel>
                      {form ? (
                        <Form send={send} close={() => open(false)} />
                      ) : (
                        <button className="km-go" onClick={() => open(true)}>
                          <Plus size={16} />
                          New memory
                        </button>
                      )}
                      <SectionHeader title="Evidence sources" icon={ScanLine} />
                      <p>
                        Suggestions need your confirmation. Observed
                        associations never set a planning preference.
                      </p>
                      <button onClick={() => send({ action: "twin" })}>
                        Review 90-day Twin
                      </button>
                      {options.length > 0 && (
                        <>
                          <label>
                            Saved evidence
                            <select
                              value={trial}
                              onChange={(e) => select(e.target.value)}
                            >
                              <option value="">Choose a source</option>
                              {options.map((x) => (
                                <option key={x.ref} value={x.ref}>
                                  {x.origin} · {x.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <button
                            disabled={!options.some((x) => x.ref === trial)}
                            onClick={() => {
                              const x = options.find((x) => x.ref === trial);
                              if (x && x.origin !== "task")
                                send({
                                  action: "candidate",
                                  origin: x.origin,
                                  ref: x.ref,
                                });
                            }}
                          >
                            Propose from source
                          </button>
                        </>
                      )}
                      <Link href="/experiments">Experiment Lab →</Link>
                    </Panel>
                  )}
                  <Panel>
                    <h3>From goal to action</h3>
                    <p>
                      Connect a goal to the project, milestone and task that
                      move it forward.
                    </p>
                    <button onClick={() => go(1)}>Open knowledge graph</button>
                  </Panel>
                </aside>
              </div>
            </>
          )}
        </fieldset>
      )}
    </Workspace>
  );
}
