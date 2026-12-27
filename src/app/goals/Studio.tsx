"use client";
import { useState, useEffect, type FormEvent } from "react";
import {
  BookOpen,
  Map as Road,
  ClipboardCheck,
  Timer,
  Layers,
  CalendarDays,
  Flame,
} from "lucide-react";
import { memoryApi } from "@/components/ui/Memory";
import type { Studio, Candidate } from "@/lib/learningProgress";
import type { Mark } from "@/lib/learningContract";
import { Roadmap, Starter } from "./Roadmap";
import { Assessments } from "./Assessments";
import { Evidence, Reviews, Plan } from "./LearningActions";
import "../memory/memory.css";
import "./learning.css";
const tabs = [
  "Overview",
  "Roadmap",
  "Evidence",
  "Assessments",
  "Reviews",
  "Gaps",
  "Plan",
] as const;
const icons = [
  BookOpen,
  Road,
  Layers,
  ClipboardCheck,
  Timer,
  Flame,
  CalendarDays,
];
type Tab = (typeof tabs)[number];
export type ResponseData = {
  id: string;
  mark: Mark;
  corrections: string[];
  date?: string;
  proposal?: string;
  plan?: Candidate[];
};
export type Props = {
  id: string;
  d: Studio;
  go: (t: Tab) => void;
  choose: (s: string) => void;
  save: (v: unknown, graph?: boolean) => Promise<ResponseData | undefined>;
};
export function fieldValues(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
}
async function api(body?: unknown) {
  const r = await fetch(
    "/api/intelligence/learning",
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Refresh to retry.");
  return d;
}
function Overview(props: Props) {
  const { d, choose, go, id } = props;
  const [group, set] = useState("");
  const s = d.groups.find((x) => x.id === group) ?? d.summary;
  const rows = d.rows.filter((x) => !group || x.path.includes(group));
  const due = d.reviews.filter((x) => x.state === "current" && x.date <= d.day);
  const next = d.reviews
    .filter((x) => x.state === "current")
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const percent = s.total ? Math.round((s.demonstrated * 100) / s.total) : 0;
  if (!d.rows.length)
    return (
      <div className="ls-pair">
        <Starter save={props.save} />
        <div className="ls-card">
          <h3>Build your own path</h3>
          <p>
            Start with a goal, link a skill and define what counts as evidence.
            You can reuse your current projects and planner tasks.
          </p>
          <button onClick={() => go("Roadmap")}>Open roadmap</button>
        </div>
      </div>
    );
  return (
    <div className="ls-grid">
      <section className="ls-card">
        <div className="ls-line">
          <h3>Learning objectives</h3>
          <select
            aria-label="Skill or milestone"
            value={group}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">All skills</option>
            {d.groups
              .filter((g) => g.total)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
          </select>
        </div>
        {rows.map((x) => (
          <div className="ls-item" key={x.id}>
            <div className="ls-line">
              <button aria-pressed={x.id === id} onClick={() => choose(x.id)}>
                {x.label}
              </button>
              <small className={x.demonstrated ? "teal" : "cyan"}>
                {x.state}
              </small>
            </div>
            <p>
              {x.blocked.length
                ? "Requires " + x.blocked.join(", ")
                : x.demonstrated
                  ? "Rule met"
                  : "Available"}{" "}
              ·{" "}
              {x.rule.criterion === "test"
                ? x.rule.minimum +
                  " × ≥ " +
                  x.rule.threshold +
                  "% on one current version"
                : x.rule.criterion === "practical"
                  ? "Practical evidence"
                  : "Confirmed milestone"}
            </p>
            <p>
              {x.minutes} min · {x.assessed} scored · {x.recalls} recall ratings{" "}
              {x.lastRecall && " · Latest " + x.lastRecall}
            </p>
            {x.id === id && (
              <div className="ls-line">
                <button onClick={() => go("Evidence")}>Log activity</button>
                <button onClick={() => go("Assessments")}>Assess</button>
              </div>
            )}
          </div>
        ))}
        <button onClick={() => go("Roadmap")}>+ Add objective</button>
      </section>
      <aside className="ls-stack">
        <section className="ls-card ls-stat">
          <h3>Objective progress</h3>
          <div className="ls-line">
            <svg
              viewBox="0 0 120 120"
              width="118"
              height="118"
              role="img"
              aria-label={percent + " percent of objectives demonstrated"}
            >
              <circle
                cx="60"
                cy="60"
                r="51"
                fill="none"
                stroke="var(--os-border)"
                strokeWidth="9"
              />
              <circle
                cx="60"
                cy="60"
                r="51"
                pathLength="100"
                fill="none"
                stroke="var(--ls-teal)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={percent + " 100"}
                transform="rotate(-90 60 60)"
              />
              <text
                x="60"
                y="67"
                textAnchor="middle"
                fontWeight="600"
                fontSize="22"
                fill="currentColor"
              >
                {percent}%
              </text>
            </svg>
            <div>
              <b>
                {s.demonstrated} / {s.total} demonstrated
              </b>
              <p>{s.outstanding} outstanding</p>
              <p>{s.active} with activity</p>
              <p>{s.assessments} scored attempts</p>
            </div>
          </div>
          <p>
            Based on your completion rules. Time alone cannot demonstrate a
            skill.
          </p>
        </section>
        <section className="ls-card">
          <h3>Next review</h3>
          <p className={due.length ? "warm" : ""}>
            {due.length
              ? due.length + " due through today"
              : next
                ? next.date +
                  " · " +
                  d.rows.find((x) => x.id === next.nodeId)?.label
                : "No reviews scheduled"}
          </p>
          <button onClick={() => go("Reviews")}>Open revision queue</button>
        </section>
        {d.groups
          .filter((g) => g.kind === "Milestone")
          .map((m) => (
            <details className="ls-card" key={m.id}>
              <summary>
                {m.label} · {m.demonstrated}/{m.total}
              </summary>
              {d.rows
                .filter((x) => x.path.includes(m.id))
                .map((x) => (
                  <p key={x.id}>
                    {x.label} · {x.state}
                  </p>
                ))}
            </details>
          ))}
      </aside>
    </div>
  );
}
function Gaps({ d, choose, go }: Props) {
  return (
    <div className="ls-card">
      <h3>Evidence to revisit</h3>
      <p>
        Missing records leave questions open. They do not establish lack of
        understanding.
      </p>
      {d.groups
        .filter((x) => x.needsTask)
        .map((x) => (
          <p key={x.id}>{x.label} · Link a task on the roadmap.</p>
        ))}
      {d.rows
        .filter((x) => x.gaps.length)
        .map((x) => (
          <div key={x.id} className="ls-item">
            <button
              onClick={() => {
                choose(x.id);
                go(x.blocked.length ? "Roadmap" : "Evidence");
              }}
            >
              {x.label}
            </button>
            {x.gaps.map((g, i) => (
              <p key={i}>{g}</p>
            ))}
          </div>
        ))}
      <a href="/memory">Review approved strategies and memory controls →</a>
    </div>
  );
}
export default function LearningStudio() {
  const [open, expand] = useState(false),
    [tab, show] = useState<Tab>("Overview"),
    [data, set] = useState<Studio>(),
    [selected, choose] = useState(""),
    [busy, wait] = useState(false),
    [message, say] = useState("");
  useEffect(() => {
    let live = true;
    const initial = new URLSearchParams(location.search).get("learning");
    if (initial)
      Promise.resolve().then(() => {
        if (live) {
          expand(true);
          if (initial === "reviews") show("Reviews");
        }
      });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    let live = true;
    api()
      .then((x) => {
        if (live) set(x);
      })
      .catch(() => {
        if (live)
          say("Could not load Learning Studio. Close and reopen to retry.");
      });
    return () => {
      live = false;
    };
  }, [open]);
  const id = data?.rules[selected] ? selected : (data?.rows[0]?.id ?? "");
  const save: Props["save"] = async (v, graph) => {
    if (busy) return;
    wait(true);
    say("");
    try {
      const r = graph ? await memoryApi("", v) : await api(v);
      const next = await api();
      set(next);
      if (next.rules[r.id]) choose(r.id);
      say(
        r.proposal
          ? "Pending approval. No plan changed."
          : "Saved · " + next.source,
      );
      return r;
    } catch (e) {
      say(e instanceof Error ? e.message : "Check your connection.");
    } finally {
      wait(false);
    }
  };
  const go = (t: Tab) => {
    show(t);
    say("");
  };
  const Content = {
    Overview,
    Roadmap,
    Assessments,
    Reviews,
    Evidence,
    Gaps,
    Plan,
  }[tab];
  return (
    <section className="ls" aria-label="Learning Studio">
      <header className="ls-head">
        <div>
          <small>GROWTH / {data?.source ?? "LEARNING"}</small>
          <h2>Learning Studio</h2>
          <p>
            {data?.rows.length
              ? data.summary.total +
                " objectives · " +
                data.summary.demonstrated +
                " demonstrated"
              : "Build a skill, test your recall and plan your next review."}
          </p>
        </div>
        <svg aria-hidden="true" viewBox="0 0 230 120">
          <defs>
            <linearGradient id="ls-page" x2="1" y2="1">
              <stop stopColor="#ffc45f" />
              <stop offset="1" stopColor="#fa8457" />
            </linearGradient>
          </defs>
          <g fill="none" stroke="#aa94fe" strokeWidth="1.6">
            <ellipse
              cx="118"
              cy="70"
              rx="110"
              ry="28"
              transform="rotate(-14 118 70)"
            />
            <path d="M31 40L92 18L141 34L181 8" />
          </g>
          <path d="M43 55L110 81L183 53L195 77L113 111L30 77Z" fill="#7164cc" />
          <path d="M39 70L111 98L188 68L188 77L112 107L39 77Z" fill="#b6a4fc" />
          <path
            d="M43 43Q79 32 112 59Q145 32 181 42L188 71Q150 66 112 98Q73 67 36 71Z"
            fill="url(#ls-page)"
          />
          <path
            d="M112 59V98M56 51Q78 49 99 64M54 60Q74 58 99 74M129 65Q145 51 168 51M129 73Q145 60 170 60"
            fill="none"
            stroke="#fff2bf"
            strokeWidth="3"
          />
          {[31, 92, 141, 181].map((x, i) => (
            <circle
              key={x}
              cx={x}
              cy={[40, 18, 34, 8][i]}
              r="5"
              fill="#46e0cc"
            />
          ))}
        </svg>
        <button
          className="primary"
          aria-expanded={open}
          onClick={() => {
            say("");
            expand(!open);
          }}
        >
          {open ? "Close studio" : "Open studio"}
        </button>
      </header>
      {open && (
        <>
          <div className="ls-line ls-nav">
            {tabs.map((t, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={t}
                  aria-pressed={tab === t}
                  disabled={!id && i > 1}
                  onClick={() => go(t)}
                >
                  <Icon size={16} />
                  {t}
                </button>
              );
            })}
          </div>
          <div role="status" className="ls-status">
            {busy ? "Saving…" : message}
          </div>
          {data ? (
            <fieldset disabled={busy} className="ls-stack ls-body">
              {["Evidence", "Assessments", "Reviews"].includes(tab) && (
                <label>
                  Learning objective
                  <select value={id} onChange={(e) => choose(e.target.value)}>
                    {data.rows.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <Content
                key={tab === "Assessments" || tab === "Evidence" ? id : tab}
                {...{ d: data, id, choose, save, go }}
              />
            </fieldset>
          ) : (
            !message && <p>Loading your roadmap…</p>
          )}
        </>
      )}
    </section>
  );
}
