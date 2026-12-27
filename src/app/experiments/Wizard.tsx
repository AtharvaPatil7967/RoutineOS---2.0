import { useEffect, useState } from "react";
import {
  ArrowRight,
  Sunrise,
  Timer,
  NotebookPen,
  Layers,
  ListChecks,
  CalendarDays,
  Brain,
  RotateCcw,
  Plus,
} from "lucide-react";
import { Panel, SectionHeader } from "@/components/ui/Workspace";
import { shift } from "@/lib/behavior";
import {
  metrics,
  templates,
  protocol,
  draft,
  manual,
  unit,
  dates,
  type Metric,
  type Protocol,
} from "@/lib/labContract";
const icons = [
  Sunrise,
  Timer,
  NotebookPen,
  Layers,
  ListChecks,
  CalendarDays,
  Brain,
  RotateCcw,
  Plus,
];
export const methods = {
  blocked: "Randomized pairs",
  crossover: "Fixed crossover",
  manual: "Manual sequence",
};
export function Method() {
  return (
    <details>
      <summary>How the comparison works</summary>
      <p>
        Each assigned date counts equally. We compare daily averages by original
        assignment, A minus B. Only complete randomized pairs can support a
        difference. Each pair gets AB or BA by a separate coin flip. A two-sided
        test compares your difference with the results of flipping those
        assignments under no effect.
      </p>
      <p>
        We require at least six pairs, both orders at least twice, full
        adherence, no interruptions or strong order signal, p ≤ 0.05 and a
        difference large enough to matter to you. A same-day start, missing
        records or effects that persist across days can limit interpretation.
        Other designs are descriptive. No interim tests.
      </p>
    </details>
  );
}
export function Wizard({
  initial,
  today,
  save,
  close,
}: {
  initial?: Protocol;
  today: string;
  save: (p: Protocol) => void;
  close?: () => void;
}) {
  const [p, edit] = useState(initial ?? draft(0, shift(today, 1))),
    [step, go] = useState(initial ? 1 : 0);
  const [quizzes, setQuizzes] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => {
    if (p.primary !== "fraction") return;
    let live = true;
    fetch("/api/intelligence/learning?view=quizzes", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (live) setQuizzes(d.items ?? []);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [p.primary]);
  function patch<K extends keyof Protocol>(k: K, v: Protocol[K]) {
    edit({ ...p, [k]: v });
  }
  const field = (
    k:
      | "title"
      | "a"
      | "b"
      | "question"
      | "hypothesis"
      | "measure"
      | "eligibility",
    label: string,
  ) => (
    <label>
      {label}
      <input
        value={p[k]}
        maxLength={k === "title" ? 80 : k === "a" || k === "b" ? 70 : 180}
        onChange={(e) => patch(k, e.target.value)}
      />
    </label>
  );
  const num = (
    k:
      | "threshold"
      | "minimum"
      | "pairs"
      | "minutes"
      | "available"
      | "fixed"
      | "personal"
      | "rest",
    label: string,
    min = 0,
    max = 1440,
  ) => (
    <label>
      {label}
      <input
        type="number"
        value={Number.isNaN(p[k]) ? "" : p[k]}
        min={min}
        max={max}
        step={k === "threshold" ? "any" : 1}
        onChange={(e) => patch(k, e.target.valueAsNumber)}
      />
    </label>
  );
  const valid = protocol.safeParse(p);
  const choices = Object.keys(metrics) as Metric[];
  return (
    <Panel className="lab-wizard">
      <SectionHeader
        title={
          [
            "Choose a template",
            "Define your comparison",
            "Set the observation window",
          ][step]
        }
      >
        {close && <button onClick={close}>Close</button>}
      </SectionHeader>
      <div className="lab-steps">
        {["Design", "Outcomes", "Schedule", "Review"].map((s, i) => (
          <span key={s} aria-current={step === i ? "step" : undefined}>
            {i + 1} · {s}
          </span>
        ))}
      </div>
      {step === 0 ? (
        <>
          <p>
            Start with a study or planning question. You can change every detail
            before review.
          </p>
          <div className="lab-library">
            {templates.map(([title, a, b, m], i) => {
              const Icon = icons[i];
              return (
                <button
                  key={title}
                  onClick={() => {
                    edit(draft(i, shift(today, 1)));
                    go(1);
                  }}
                >
                  <Icon size={22} />
                  <b>{title}</b>
                  <small>
                    {i === 8
                      ? "Define a measurable productivity outcome"
                      : a + " vs " + b}
                  </small>
                  <span>
                    {i === 8 ? "Start from scratch" : metrics[m][0]}{" "}
                    <ArrowRight size={14} />
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : step === 1 ? (
        <div className="lab-stack" key="outcomes">
          {field("title", "Experiment title")}
          {field("question", "Research question")}
          {field("hypothesis", "Hypothesis")}
          <div className="lab-grid">
            {field("a", "Strategy A")}
            {field("b", "Strategy B")}
          </div>
          {field(
            "eligibility",
            "Eligible days · choose dates that meet this rule",
          )}
          <div className="lab-grid">
            <label>
              Primary outcome
              <select
                value={p.primary}
                onChange={(e) => {
                  const primary = e.target.value as Metric;
                  edit({
                    ...p,
                    primary,
                    quiz: undefined,
                    measure: p.quiz
                      ? "Questions answered correctly"
                      : p.measure,
                    secondary: null,
                    threshold: primary === "count" ? 1 : 10,
                  });
                }}
              >
                {choices.map((k) => (
                  <option key={k} value={k}>
                    {metrics[k][0]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Secondary outcome · optional
              <select
                value={p.secondary ?? ""}
                onChange={(e) =>
                  patch("secondary", (e.target.value as Metric) || null)
                }
              >
                <option value="">None</option>
                {choices
                  .filter((k) => k !== p.primary && !manual(k))
                  .map((k) => (
                    <option key={k} value={k}>
                      {metrics[k][0]}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <p>
            {p.quiz
              ? "First eligible submission per UTC day, scored against one fixed version. Missing results stay missing."
              : metrics[p.primary][1]}{" "}
            {p.secondary && metrics[p.secondary][1]} Each day runs from midnight
            to midnight UTC. Missing values stay unknown. Record the strategy
            followed separately.
          </p>
          {p.primary === "fraction" && (
            <label>
              Outcome source
              <select
                value={p.quiz ?? ""}
                onChange={(e) => {
                  const q = quizzes.find((x) => x.id === e.target.value);
                  edit({
                    ...p,
                    quiz: q?.id,
                    measure: q
                      ? "First daily score · " + q.label
                      : "Questions answered correctly",
                  });
                }}
              >
                <option value="">Manual counts</option>
                {quizzes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.label}
                  </option>
                ))}
                {p.quiz && !quizzes.some((q) => q.id === p.quiz) && (
                  <option value={p.quiz}>{p.measure}</option>
                )}
              </select>
            </label>
          )}
          {manual(p.primary) &&
            !p.quiz &&
            field("measure", "What items will you count?")}
          {num(
            "threshold",
            "Smallest meaningful difference (" +
              (unit(p.primary) === "%"
                ? "percentage points"
                : unit(p.primary)) +
              ")",
            0.000001,
            10000,
          )}
          <p>
            Choose a measure where more is better. Study time alone cannot
            measure learning.
          </p>
          <div className="lab-row">
            {!initial && <button onClick={() => go(0)}>Templates</button>}
            <button className="lab-main" onClick={() => go(2)}>
              Configure schedule <ArrowRight size={16} />
            </button>
          </div>
        </div>
      ) : (
        <div className="lab-stack" key="schedule">
          <div className="lab-grid">
            <label>
              First date · UTC
              <input
                type="date"
                value={p.start}
                min={today}
                max={shift(today, 90)}
                onChange={(e) => patch("start", e.target.value)}
              />
            </label>
            <label>
              Assignment
              <select
                value={p.method}
                onChange={(e) =>
                  edit({
                    ...p,
                    method: e.target.value as Protocol["method"],
                    manual: "",
                  })
                }
              >
                {Object.entries(methods).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {num("pairs", "Pairs of dates · 2 to 28", 2, 28)}
            {num("minimum", "Minimum readings per strategy", 2, 28)}
          </div>
          {p.method === "manual" && (
            <label>
              One A or B per date
              <input
                value={p.manual}
                maxLength={56}
                onChange={(e) => patch("manual", e.target.value.toUpperCase())}
              />
            </label>
          )}
          <label className="lab-check">
            <input
              type="checkbox"
              checked={!!p.gap}
              onChange={(e) => patch("gap", +e.target.checked)}
            />
            Leave a washout day between activities
          </label>
          <p>
            {p.method === "blocked"
              ? "Random order within each pair."
              : "Descriptive only. " +
                (p.method === "crossover"
                  ? "Repeats AB then BA."
                  : "You choose each assignment.")}{" "}
            {valid.success && (
              <>
                Last date {dates(p).at(-1)} · {2 * p.pairs} observations.
              </>
            )}{" "}
            {p.start === today && "Starting today limits conclusions."}
          </p>
          <h3>Daily time budget · minutes</h3>
          <p>
            Reserve enough time for either strategy. Existing plans and
            protected time are checked again on approval.
          </p>
          <div className="lab-grid">
            {num("minutes", "Time needed", 1, 480)}
            {num("available", "Total time before reserves")}
            {num("fixed", "Additional fixed time")}
            {num("personal", "Protected personal time")}
            {num("rest", "Protected rest")}
          </div>
          <Method />
          {!valid.success && (
            <p role="alert">
              {valid.error.issues
                .map((x) => [x.path.join(" "), x.message].join(" "))
                .join(" · ")}
            </p>
          )}
          <div className="lab-row">
            <button onClick={() => go(1)}>Back</button>
            <button
              className="lab-main"
              disabled={!valid.success}
              onClick={() => save(p)}
            >
              {initial ? "Save revision" : "Save draft"}
            </button>
          </div>
        </div>
      )}
    </Panel>
  );
}
