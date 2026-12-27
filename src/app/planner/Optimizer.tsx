"use client";
import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import {
  GitBranch,
  ShieldCheck,
  CalendarClock,
  ArrowRight,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  names,
  reasons,
  dateAt,
  capacity,
  settings as schema,
  type Input,
  type Entry,
  type Disruption,
  type Settings,
  type Packet,
  type Saved,
  type Range,
  type Action,
} from "@/lib/optimizationContract";
import "./optimizer.css";

const api = "/api/intelligence/optimization";
async function call(action?: Action) {
  const r = await fetch(
    api,
    action
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action),
        }
      : { cache: "no-store" },
  );
  const data = await r.json();
  if (!r.ok) throw Error(data.error ?? "Planner unavailable.");
  return data;
}
const label = (d: string) =>
  new Date(d).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  });
const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
const fmt = (n: number) => n + " min";
const strategies = {
  priority: "Higher priority, then earlier deadlines.",
  deadline: "Earlier deadlines, then higher priority.",
  balanced: "Preferred tasks first, then days with more spare time.",
  stable: "Keep original dates when feasible.",
  search:
    "Compare priority totals, goal coverage, deadlines and stability in order.",
};
function Num({
  name,
  n,
  set,
  min = 0,
  max = 1440,
}: {
  name: string;
  n: number;
  set: (v: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label>
      {name}
      <input
        type="number"
        min={min}
        max={max}
        value={Number.isNaN(n) ? "" : n}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
    </label>
  );
}
function Builder({
  s,
  edit,
  base,
}: {
  s: Settings;
  edit: (v: Partial<Settings>) => void;
  base: Input;
}) {
  const event = s.event;
  const taskEdit = (i: number, v: Partial<Entry>) =>
    edit({ tasks: s.tasks.map((x, j) => (j === i ? { ...x, ...v } : x)) });
  const change = (v: Partial<Disruption>) =>
    event && edit({ event: { ...event, ...v } });
  const needsTask = (k: string) => !["loss", "commitment", "delay"].includes(k);
  const dayOptions = base.days.map((_, i) => (
    <option key={i} value={i}>
      {label(dateAt(s, i))}
    </option>
  ));
  const eventInput = event && !["cancelled", "missed"].includes(event.kind);
  return (
    <>
      <div className="op-line">
        <h3>Planning limits</h3>
        <button
          onClick={() =>
            edit({
              event: event
                ? null
                : {
                    kind: "loss",
                    origin: "hypothetical",
                    task: null,
                    value: 120,
                  },
            })
          }
        >
          {event ? "Exit recovery" : "Recovery mode"}
        </button>
      </div>
      {event && (
        <div className="op-event">
          <h3>
            <RotateCcw size={16} /> Recovery mode
          </h3>
          <p>
            Explore a disruption. No event is recorded as actual unless you
            confirm its source.
          </p>
          <div className="op-fields">
            <label>
              Disruption
              <select
                value={event.kind}
                onChange={(e) => {
                  const kind = e.target.value as Disruption["kind"];
                  change({
                    kind,
                    origin: "hypothetical",
                    task: needsTask(kind) ? (s.tasks[0]?.id ?? null) : null,
                    value:
                      kind === "priority" ? 5 : kind === "deadline" ? 1 : 60,
                  });
                }}
              >
                {Object.entries(reasons).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Event source
              <select
                value={event.origin}
                onChange={(e) =>
                  change({ origin: e.target.value as Disruption["origin"] })
                }
              >
                <option value="hypothetical">Hypothetical</option>
                <option value="confirmed">I confirm this happened</option>
                {event.kind === "missed" && (
                  <option value="incomplete">Unchecked block today</option>
                )}
              </select>
            </label>
            {needsTask(event.kind) && (
              <label>
                Affected task
                <select
                  value={event.task ?? ""}
                  onChange={(e) => change({ task: e.target.value })}
                >
                  <option value="">Select task</option>
                  {s.tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {eventInput ? (
              <Num
                name={
                  event.kind === "priority"
                    ? "New priority"
                    : event.kind === "deadline"
                      ? "Due day (1 = first)"
                      : "Change in minutes"
                }
                n={event.value}
                min={1}
                set={(value) => change({ value })}
              />
            ) : (
              <small>
                Move only to a later day. Allow deferral if no day is left.
              </small>
            )}
          </div>
        </div>
      )}
      <div className="op-fields">
        <Num
          name="Daily capacity · min"
          n={s.available}
          set={(available) => edit({ available })}
        />
        <Num
          name="Protected rest · min"
          n={s.rest}
          set={(rest) => edit({ rest })}
        />
        <Num
          name="Personal reserve · min"
          n={s.personal}
          set={(personal) => edit({ personal })}
        />
        <Num
          name="Fixed per day · min"
          n={s.fixed}
          set={(fixed) => edit({ fixed })}
        />
        <label>
          Placement
          <select
            value={s.mode}
            onChange={(e) =>
              edit(
                e.target.value === "clock"
                  ? {
                      mode: "clock",
                      opening: Math.max(540, s.opening),
                      closing: Math.min(1080, s.closing),
                    }
                  : { mode: "duration" },
              )
            }
          >
            <option value="duration">Duration only</option>
            <option value="clock">Set UTC window</option>
          </select>
        </label>
        <label>
          Assumed execution %
          <input
            type="number"
            placeholder="Optional"
            min={0}
            max={100}
            value={s.rate ?? ""}
            onChange={(e) =>
              edit({
                rate: e.target.value === "" ? null : e.target.valueAsNumber,
              })
            }
          />
        </label>
      </div>
      {s.mode === "clock" && (
        <div className="op-fields">
          <Num
            name="Open · UTC minute"
            n={s.opening}
            set={(opening) => edit({ opening })}
          />
          <Num
            name="Close · UTC minute"
            n={s.closing}
            set={(closing) => edit({ closing })}
          />
          <label>
            Window preference
            <select
              value={s.preference}
              onChange={(e) =>
                edit({ preference: e.target.value as Settings["preference"] })
              }
            >
              <option value="early">Early</option>
              <option value="late">Late</option>
              <option value="either">Either</option>
            </select>
          </label>
          <small>
            {clock(s.opening)} – {clock(s.closing)} UTC · confirm the window
            before generating.
          </small>
        </div>
      )}
      <small>
        Daily capacity includes commitments and reserves. Use remaining minutes
        for today. Window {clock(s.opening)}–{clock(s.closing)} UTC. Saved sleep
        and protected time set minimums.
      </small>
      <details>
        <summary>Timed fixed commitments · {s.blocks.length}</summary>
        <p>
          Minutes from midnight UTC. Add only commitments outside the daily
          fixed total.
        </p>
        {s.blocks.map((b, i) => {
          const replace = (v: Partial<typeof b>) =>
            edit({
              blocks: s.blocks.map((x, j) => (j === i ? { ...b, ...v } : x)),
            });
          return (
            <div className="op-fields" key={i}>
              <label>
                Day
                <select
                  value={b.day}
                  onChange={(e) => replace({ day: +e.target.value })}
                >
                  {dayOptions}
                </select>
              </label>
              <Num
                name="Start minute"
                n={b.start}
                set={(start) => replace({ start })}
              />
              <Num
                name="End minute"
                n={b.end}
                set={(end) => replace({ end })}
              />
              <button
                onClick={() =>
                  edit({ blocks: s.blocks.filter((_, j) => j !== i) })
                }
              >
                Remove interval
              </button>
            </div>
          );
        })}
        {s.blocks.length < 12 && (
          <button
            onClick={() =>
              edit({ blocks: [...s.blocks, { day: 0, start: 720, end: 780 }] })
            }
          >
            Add commitment
          </button>
        )}
      </details>
      <div className="op-line">
        <h3>Remaining tasks · {s.tasks.length}</h3>
        <button
          disabled={s.tasks.length >= 50}
          onClick={() =>
            edit({
              tasks: [
                ...s.tasks,
                {
                  id: "n" + crypto.randomUUID(),
                  label: "Study session",
                  kind: "study",
                  minutes: 45,
                  priority: 3,
                  required: false,
                  original: null,
                  after: null,
                  due: s.length - 1,
                  favorite: false,
                },
              ],
            })
          }
        >
          <Plus size={15} />
          Add task
        </button>
      </div>
      <small>
        Priority 5 is highest. Required tasks must fit. Other tasks may be
        deferred beyond this plan. Whole tasks only.
      </small>
      {s.tasks.map((t, i) => {
        const added = !base.settings.tasks.some((x) => x.id === t.id);
        return (
          <details
            className="op-task"
            key={t.id}
            open={s.tasks.length <= 3 || added}
          >
            <summary>
              {t.label} · {fmt(t.minutes)} · P{t.priority}{" "}
              {t.required ? "· required" : ""}
            </summary>
            <div className="op-fields">
              {added ? (
                <>
                  <label>
                    Task name
                    <input
                      value={t.label}
                      maxLength={80}
                      onChange={(e) => taskEdit(i, { label: e.target.value })}
                    />
                  </label>
                  <label>
                    Category
                    <select
                      value={t.kind}
                      onChange={(e) =>
                        taskEdit(i, { kind: e.target.value as Entry["kind"] })
                      }
                    >
                      {["study", "exercise", "personal", "break"].map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                  <Num
                    name="Task minutes"
                    min={1}
                    max={480}
                    n={t.minutes}
                    set={(minutes) => taskEdit(i, { minutes })}
                  />
                </>
              ) : (
                <small>
                  {t.original === null
                    ? "Scenario task"
                    : label(dateAt(s, t.original))}{" "}
                  · {t.kind}
                </small>
              )}
              <Num
                name="Priority"
                min={1}
                max={5}
                n={t.priority}
                set={(priority) => taskEdit(i, { priority })}
              />
              <label>
                Due by
                <select
                  value={t.due}
                  onChange={(e) => taskEdit(i, { due: +e.target.value })}
                >
                  {dayOptions}
                </select>
              </label>
              <label>
                Start after
                <select
                  disabled={
                    !!base.settings.tasks.find((x) => x.id === t.id)?.after
                  }
                  value={t.after ?? ""}
                  onChange={(e) =>
                    taskEdit(i, { after: e.target.value || null })
                  }
                >
                  <option value="">No prerequisite</option>
                  {s.tasks
                    .filter((x) => x.id !== t.id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.label}
                      </option>
                    ))}
                </select>
              </label>
              <label className="op-check">
                <input
                  type="checkbox"
                  checked={t.required}
                  onChange={(e) => taskEdit(i, { required: e.target.checked })}
                />
                Required
              </label>
              <label className="op-check">
                <input
                  type="checkbox"
                  checked={t.favorite}
                  onChange={(e) => taskEdit(i, { favorite: e.target.checked })}
                />
                Preferred task
              </label>
              {added && (
                <button
                  onClick={() =>
                    edit({
                      tasks: s.tasks
                        .filter((x) => x.id !== t.id)
                        .map((x) =>
                          x.after === t.id ? { ...x, after: null } : x,
                        ),
                    })
                  }
                >
                  Remove task
                </button>
              )}
            </div>
          </details>
        );
      })}
    </>
  );
}
function Results({
  packet,
  index,
  choose,
}: {
  packet: Packet;
  index: number;
  choose: (n: number) => void;
}) {
  const { report: r, input: x } = packet,
    s = x.settings,
    c = r.candidates[index];
  const estimate = (n: number) =>
    s.rate === null ? null : Math.round(((n + x.retainedStudy) * s.rate) / 100);
  const e = s.event;
  return (
    <div className="op-results" aria-live="polite">
      <h3>
        <GitBranch size={17} />
        {e ? "Recovery alternatives" : "Plan comparison"}
      </h3>
      {e && (
        <div className="op-event">
          {reasons[e.kind]} · {e.origin}{" "}
          {e.task
            ? " · " + s.tasks.find((t) => t.id === e.task)?.label
            : " · first day"}{" "}
          {["missed", "cancelled"].includes(e.kind)
            ? ""
            : " · " +
              e.value +
              (["priority", "deadline"].includes(e.kind) ? "" : " min")}
        </div>
      )}
      <small>
        {x.source} · {s.start} to {dateAt(s, s.length - 1)} UTC ·{" "}
        {s.mode === "clock" ? "Time blocks" : "Duration only"}
      </small>
      {r.issues.map((issue) => (
        <p className="op-warn" key={issue}>
          {r.status} · {issue}
        </p>
      ))}
      <div className="op-alts">
        {r.candidates.map((a, i) => (
          <button
            key={a.strategy}
            aria-pressed={i === index}
            onClick={() => choose(i)}
          >
            <strong>{names[a.strategy]}</strong>
            <b>{fmt(a.metrics.assigned)}</b>
            <small>
              {a.metrics.priority} priority points · {a.metrics.covered} on time
            </small>
            <small>
              {a.deferred.length} deferred · {a.metrics.changes} shifted or
              removed
            </small>
            <small>
              {fmt(a.metrics.unused.reduce((u, v) => u + v, 0))} spare ·{" "}
              {estimate(a.metrics.study) === null
                ? fmt(a.metrics.study) + " study due"
                : fmt(estimate(a.metrics.study)!) + " study est."}
            </small>
          </button>
        ))}
      </div>
      {c && (
        <div className="op-change" key={c.strategy}>
          <div className="op-line">
            <h3>
              <ShieldCheck size={16} />
              Validated · {names[c.strategy]}
            </h3>
            <small>
              {r.attempts.find((a) => a.strategy === c.strategy)?.status}
            </small>
          </div>
          <p>
            {strategies[c.strategy]} Required work and its prerequisites take
            precedence.
          </p>
          <h4>Before and after</h4>
          <small>
            {
              x.effective.filter(
                (t) =>
                  t.original !== null &&
                  c.rows.find((a) => a.id === t.id)?.day === t.original,
              ).length
            }{" "}
            original dates kept · {c.deferred.length} deferred ·{" "}
            {fmt(
              c.deferred.reduce(
                (a, id) =>
                  a + (x.effective.find((t) => t.id === id)?.minutes ?? 0),
                0,
              ),
            )}{" "}
            unscheduled
          </small>
          {x.effective.map((t, j) => {
            const row = c.rows.find((a) => a.id === t.id),
              prev = s.tasks[j];
            return (
              <div className="op-diff" key={t.id}>
                <strong>
                  {t.label} · {t.kind}
                </strong>
                <div>
                  {t.original === null ? "New" : label(dateAt(s, t.original))} ·{" "}
                  {fmt(prev.minutes)} <ArrowRight size={14} />{" "}
                  <b className={row ? "" : "op-warn"}>
                    {row
                      ? label(dateAt(s, row.day)) +
                        (row.at === null
                          ? ""
                          : " · " +
                            clock(row.at) +
                            "–" +
                            clock(row.at + t.minutes)) +
                        " · " +
                        fmt(t.minutes)
                      : "Deferred outside plan"}
                  </b>
                </div>
                <small>
                  P{t.priority} · due {label(dateAt(s, t.due))}
                  {t.after
                    ? " · after " +
                      x.effective.find((a) => a.id === t.after)?.label
                    : ""}
                  {row && row.day === t.original ? " · date kept" : ""}
                </small>
              </div>
            );
          })}
          <h4>Proposed order · UTC</h4>
          {x.days.map((d, i) => (
            <div className="op-diff" key={i}>
              <strong>{label(dateAt(s, i))}</strong>
              {c.rows
                .filter((a) => a.day === i)
                .sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
                .map((a) => (
                  <div key={a.id}>
                    {a.at !== null ? clock(a.at) + " · " : ""}
                    {x.effective.find((t) => t.id === a.id)?.label} ·{" "}
                    {fmt(a.minutes)}
                  </div>
                ))}
              <small>{fmt(c.metrics.unused[i])} unallocated</small>
            </div>
          ))}
          <h4>Goal implications</h4>
          <p>
            {x.goal !== null
              ? fmt(x.observed) + " recorded toward " + fmt(x.goal) + ". "
              : "No target linked. "}
            {s.rate === null
              ? "Enter an execution assumption for a conditional estimate."
              : fmt(estimate(c.metrics.study)!) +
                " estimated study at " +
                s.rate +
                "%."}
            {x.goal !== null && s.rate !== null
              ? " Estimated gap " +
                fmt(
                  Math.max(0, x.goal - x.observed - estimate(c.metrics.study)!),
                ) +
                "."
              : ""}
          </p>
        </div>
      )}
      <details>
        <summary>Evidence and limits</summary>
        <p>
          {x.reference} · {x.rateSource}. Retained study in goal period ·{" "}
          {fmt(x.retainedStudy)}. Daily forecasts are reference values only.
        </p>
        {x.baseline.map((b, i) =>
          b === null ? null : (
            <small key={i}>
              {dateAt(s, i)} · baseline {fmt(b)}
            </small>
          ),
        )}
        <p>
          Planner estimates and proposed minutes have no independent
          elapsed-time labels. Missing logs may understate progress. No strategy
          has proven personal effectiveness.
        </p>
        <small>
          Version 7.0 · {s.revision.slice(0, 12)} · {x.asOf}
        </small>
        {r.attempts.map((a) => (
          <small key={a.strategy}>
            {names[a.strategy]} · {a.status}
            {a.limited ? " · search limit reached" : ""}
          </small>
        ))}
      </details>
    </div>
  );
}
export default function Optimizer({ date }: { date: string }) {
  const q = useSearchParams(),
    scenario = q.get("scenario"),
    target = q.get("proposal");
  const initial: Range = {
    start: date,
    length: Math.min(7, Math.max(1, Number(q.get("span")) || 1)),
    scenario,
  };
  const [range, select] = useState(initial),
    [open, toggle] = useState(q.has("optimize") || !!scenario);
  const [base, setBase] = useState<Input | null>(null),
    [s, edit] = useState<Settings | null>(null);
  const [result, setResult] = useState<Packet | null>(null),
    [items, save] = useState<Saved[]>([]);
  const [id, pick] = useState(""),
    [index, choose] = useState(0),
    [busy, work] = useState(""),
    [msg, note] = useState(""),
    [err, fail] = useState("");
  const [confirm, ask] = useState<"approve" | "restore" | null>(null);
  const current = items.find((a) => a.id === id),
    candidate = result?.report.candidates[index];
  const reset = useCallback(() => {
    choose(0);
    setResult(null);
    pick("");
    ask(null);
    note("");
    fail("");
  }, []);
  function change(v: Partial<Settings>) {
    reset();
    edit({ ...s!, ...v });
  }
  const review = useCallback(
    (item: Saved) => {
      reset();
      setBase(null);
      edit(null);
      pick(item.id);
      setResult(item.payload);
      choose(
        Math.max(
          0,
          item.payload.report.candidates.findIndex(
            (c) => c.strategy === item.choice,
          ),
        ),
      );
    },
    [reset],
  );
  useEffect(() => {
    if (!open) return;
    let active = true;
    call()
      .then((d) => {
        if (active) {
          save(d.items);
          const found = (d.items as Saved[]).find((item) => item.id === target);
          if (found) review(found);
        }
      })
      .catch(() => {
        if (active)
          fail("Saved proposals unavailable. You can still plan manually.");
      });
    return () => {
      active = false;
    };
  }, [open, target, review]);
  async function send(action: Action) {
    work(
      action.action === "generate"
        ? "Checking alternatives…"
        : "Checking the latest records…",
    );
    note("");
    fail("");
    ask(null);
    try {
      const data = await call(action);
      if (action.action === "inspect") {
        reset();
        setBase(data.input);
        edit(data.input.settings);
        return;
      }
      if (action.action === "check") {
        note("Current · verified against the latest records.");
        return;
      }
      if (action.action === "generate") {
        setResult(data.payload);
        pick(data.id ?? "");
        choose(0);
        note(
          data.id
            ? "Saved for review. No plan changes yet."
            : "Review the constraints below.",
        );
      } else {
        if (action.action !== "reject")
          window.dispatchEvent(new Event("plan_updated"));
        setBase(null);
        edit(null);
        note(
          action.action === "approve"
            ? "Approved changes applied to the planner."
            : action.action === "restore"
              ? "Previous plan restored."
              : "All alternatives rejected. Plan unchanged.",
        );
      }
      const list = await call();
      save(list.items);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      work("");
    }
  }
  const active = result?.input ?? base,
    invalid = s && !schema.safeParse(s).success;
  const candidateCanApply =
    candidate &&
    (candidate.rows.length > 0 ||
      result!.input.effective.some((t) => t.original !== null));
  return (
    <section className="op os-panel" id="optimizer">
      <div className="op-line op-intro">
        <div>
          <h2>
            <CalendarClock size={20} />
            Smart planner
          </h2>
          <p>Compare schedules or recover time after a change.</p>
        </div>
        <button className="op-main" onClick={() => toggle(!open)}>
          {open ? "Close optimizer" : "Optimize Plan"}
        </button>
      </div>
      {open && (
        <fieldset disabled={!!busy}>
          <div className="op-line op-range">
            <strong>{label(range.start)} · UTC</strong>
            <label>
              Horizon
              <select
                value={range.length}
                disabled={!!range.scenario}
                onChange={(e) => {
                  reset();
                  setBase(null);
                  edit(null);
                  select({ ...range, length: +e.target.value });
                }}
              >
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "day" : "days"}
                  </option>
                ))}
              </select>
            </label>
            <button onClick={() => send({ action: "inspect", range })}>
              {range.scenario ? "Load saved scenario" : "Load plan"}
            </button>
            {range.scenario && (
              <button
                onClick={() => {
                  reset();
                  setBase(null);
                  edit(null);
                  select({ ...range, scenario: null });
                }}
              >
                Detach scenario
              </button>
            )}
          </div>
          <div role="status" className={err ? "op-warn" : "op-status"}>
            {busy ||
              err ||
              msg ||
              (range.scenario
                ? "Hypothetical scenario · load to review assumptions."
                : "Load a date range to see eligible tasks and remaining capacity.")}
          </div>
          <div className="op-layout">
            {s && base && (
              <div className="op-pane">
                <Builder s={s} edit={change} base={base} />
                {invalid && (
                  <small>Check task names, priorities and minutes.</small>
                )}
                <button
                  className="op-main"
                  disabled={!!invalid || !s.tasks.length}
                  onClick={() =>
                    send({ action: "generate", version: "7.0", settings: s })
                  }
                >
                  {s.event ? "Generate recovery" : "Generate proposals"}
                </button>
              </div>
            )}
            {active && (
              <div className="op-pane">
                <h3>Time budget</h3>
                <small>
                  {result
                    ? "After constraints and disruption"
                    : "Saved limits before edits · generate to refresh"}{" "}
                  · {active.source}
                </small>
                {active.days.map((d, i) => {
                  const cap = Math.min(
                      d.available,
                      Math.max(0, d.end - d.start),
                    ),
                    remaining = capacity(d),
                    free = candidate?.metrics.unused[i] ?? remaining;
                  return (
                    <div className="op-day" key={i}>
                      <div className="op-line">
                        <strong>{label(dateAt(active.settings, i))}</strong>
                        <b className={free < 0 ? "op-warn" : ""}>
                          {fmt(Math.abs(free))} {free < 0 ? "over" : "free"}
                        </b>
                      </div>
                      <div className="op-track">
                        <i
                          style={{
                            width:
                              Math.min(
                                100,
                                (100 * (cap - remaining)) / Math.max(1, cap),
                              ) + "%",
                          }}
                        />
                        <i
                          style={{
                            width:
                              (100 * (remaining - free)) / Math.max(1, cap) +
                              "%",
                          }}
                        />
                      </div>
                      <small>
                        {cap} available · {d.rest} rest · {d.personal} personal
                        ·{" "}
                        {d.fixed +
                          d.busy.reduce((a, b) => a + b.end - b.start, 0)}{" "}
                        fixed · {d.reserved} retained
                      </small>
                    </div>
                  );
                })}
                <small>
                  Amber reserves · violet assignments · teal spare minutes
                </small>
                <p>
                  {active.completed.length} checked tasks preserved. Existing
                  breaks, personal blocks and activities with recorded totals
                  stay on their dates.
                </p>
                {active.completed.map((t, i) => (
                  <small key={i}>
                    {label(dateAt(active.settings, t.day))} · {t.label} ·{" "}
                    {fmt(t.minutes)} checked
                  </small>
                ))}
                {result && (
                  <Results
                    packet={result}
                    index={index}
                    choose={(n) => {
                      ask(null);
                      choose(n);
                    }}
                  />
                )}
                {current && (
                  <div className="op-actions">
                    <strong>
                      Proposal · {current.status}
                      {current.choice ? " · " + current.choice : ""}
                    </strong>
                    {current.memory && (
                      <p>
                        This proposal used an approved memory. Review the task,
                        reserves and window before applying.{" "}
                        <a href="/memory">Inspect evidence</a>
                      </p>
                    )}
                    {current.status === "pending" && (
                      <>
                        <button onClick={() => send({ action: "check", id })}>
                          Check freshness
                        </button>
                        <button onClick={() => send({ action: "reject", id })}>
                          Reject all
                        </button>
                        <button
                          className="op-main"
                          disabled={!candidateCanApply}
                          onClick={() => ask("approve")}
                        >
                          Apply Plan
                        </button>
                      </>
                    )}
                    {current.status === "applied" && (
                      <button onClick={() => ask("restore")}>
                        Restore previous plan
                      </button>
                    )}
                    {confirm && candidate && (
                      <div className="op-event">
                        <strong>
                          {confirm === "approve"
                            ? "Apply " + names[candidate.strategy] + "?"
                            : "Restore the plan from before approval?"}
                        </strong>
                        <p>
                          {confirm === "approve"
                            ? "This writes the displayed schedule. Deferred tasks leave these dates and remain in proposal history."
                            : "This replaces the approved changes only if the records are still current."}{" "}
                          Recorded activities stay unchanged.
                        </p>
                        <button
                          className="op-main"
                          onClick={() =>
                            send(
                              confirm === "approve"
                                ? {
                                    action: "approve",
                                    id,
                                    strategy: candidate.strategy,
                                    confirm: "APPLY",
                                  }
                                : { action: "restore", id, confirm: "RESTORE" },
                            )
                          }
                        >
                          {confirm === "approve"
                            ? "Confirm and apply"
                            : "Confirm restore"}
                        </button>
                        <button onClick={() => ask(null)}>Cancel</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
          <h3>Proposal history</h3>
          {!items.length && (
            <p>Generated alternatives will appear here for review.</p>
          )}
          {items.map((item) => (
            <div key={item.id} className="op-line op-history">
              <div>
                <strong>
                  {item.payload.input.settings.event
                    ? "Recovery"
                    : "Optimization"}{" "}
                  · {item.payload.input.settings.start} · {item.status}
                </strong>
                <small>
                  {item.createdAt.slice(0, 16)} UTC ·{" "}
                  {item.payload.input.source} · {item.choice ?? "Alternatives"}{" "}
                  · {item.payload.input.settings.length} days
                </small>
                {item.outcome && (
                  <small>
                    {item.outcome.checked} checked of {item.outcome.tracked}{" "}
                    matched tasks ·{" "}
                    {item.outcome.observations
                      ? fmt(item.outcome.minutes) + " recorded study in period"
                      : "No recorded study yet"}
                    . Approval alone gives no evidence of improvement.
                  </small>
                )}
              </div>
              <button onClick={() => review(item)}>Review proposal</button>
            </div>
          ))}
        </fieldset>
      )}
    </section>
  );
}
