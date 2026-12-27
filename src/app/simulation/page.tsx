"use client";
import Image from "next/image";
import Link from "next/link";
import { MemoryTools } from "@/components/ui/Memory";
import { useEffect, useState } from "react";
import {
  GitBranch,
  Plus,
  Play,
  Save,
  Clock3,
  ChartNoAxesCombined,
  SlidersHorizontal,
  Archive,
  ChevronRight,
  Trash2,
} from "lucide-react";
import { Workspace, Panel, SectionHeader } from "@/components/ui/Workspace";
import {
  advance,
  draftSchema,
  type Proposal,
  type SimulationReport,
  type Snapshot,
} from "@/lib/scenarioContract";
import "./studio.css";

const api = "/api/intelligence/simulation";
const iso = () => new Date().toISOString().slice(0, 10);
const label = (d: string) =>
  new Date(d).toLocaleDateString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const minutes = (v: number | null) => (v === null ? "Unknown" : v + " min");
function time(v: number | null) {
  if (v === null) return "Unknown";
  const n = Math.round(v);
  return (
    (n >= 60 ? Math.floor(n / 60) + "h " : "") +
    (n % 60 || n === 0 ? (n % 60) + "m" : "")
  );
}
const axes = {
  study: "Study minutes",
  days: "Study days",
  rate: "Execution points",
  available: "Available minutes",
  fixed: "Fixed minutes",
  task: "Task minutes",
  target: "Target minutes",
};
const shocks = {
  session: "Skip first proposed study session",
  loss: "Lose time on day one",
  commitment: "Add a commitment on day one",
  day: "Lose the first day",
  defer: "Defer first daily task beyond period",
  deadline: "Move deadline one day earlier",
};
function initial(start: string): Proposal {
  return {
    key: "A",
    name: "Balanced week",
    start,
    length: 7,
    deadline: 7,
    target: 1200,
    days: [0, 1, 2, 3, 4],
    study: 120,
    policy: "add",
    rate: 80,
    opening: 0,
    closing: 1440,
    available: 1440,
    fixed: 0,
    rest: 480,
    personal: 120,
    task: 0,
    category: "projects",
    blocks: [],
    spare: 60,
    low: null,
    high: null,
    iterations: 0,
    seed: 42,
    axis: "study",
    change: 30,
    shock: "loss",
    loss: 120,
  };
}

function NumberField({
  title,
  value,
  set,
  max = 1440,
  min = 0,
  optional = false,
}: {
  title: string;
  value: number | null;
  set: (v: number) => void;
  max?: number;
  min?: number;
  optional?: boolean;
}) {
  return (
    <label>
      {title}
      <input
        type="number"
        min={min}
        max={max}
        step="1"
        value={value === null || Number.isNaN(value) ? "" : value}
        required={!optional}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
    </label>
  );
}
type Edit = (v: Partial<Proposal>) => void;
function Builder({
  s,
  edit,
  today,
}: {
  s: Proposal;
  edit: Edit;
  today: string;
}) {
  const start = s.start || today;
  const indexes = Array.from({ length: s.length }, (_, i) => i);
  function horizon(n: number) {
    return {
      length: n,
      deadline: n,
      days: Array.from({ length: n }, (_, i) => i),
      blocks: s.blocks.filter((b) => b.offset < n),
    };
  }
  function field(k: keyof Proposal, title: string, max = 1440, min = 0) {
    return (
      <NumberField
        title={title}
        value={s[k] as number | null}
        min={min}
        max={max}
        set={(v) => edit({ [k]: v })}
      />
    );
  }
  const changeBlock = (i: number, v: Partial<Proposal["blocks"][number]>) =>
    edit({ blocks: s.blocks.map((b, j) => (i === j ? { ...b, ...v } : b)) });
  return (
    <div className="ss-form">
      <label>
        Scenario name
        <input
          value={s.name}
          maxLength={60}
          onChange={(e) => edit({ name: e.target.value })}
        />
      </label>
      <div className="ss-two">
        <label>
          Start · UTC
          <input
            type="date"
            min={today}
            max={advance(today, 28)}
            value={s.start}
            onChange={(e) => edit({ start: e.target.value })}
          />
        </label>
        <label>
          Period
          <select
            value={s.length}
            onChange={(e) => edit(horizon(+e.target.value))}
          >
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <option value={n} key={n}>
                {n === 1 ? "1 day" : n + " days"}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="ss-head">
        <strong>Study days</strong>
        <small>{s.days.length} selected</small>
      </div>
      <div className="ss-days">
        {indexes.map((i) => {
          const d = advance(start, i);
          const chosen = s.days.includes(i);
          return (
            <button
              type="button"
              key={d}
              aria-label={label(d)}
              aria-pressed={chosen}
              onClick={() =>
                edit({
                  days: chosen
                    ? s.days.filter((j) => j !== i)
                    : [...s.days, i].sort((a, b) => a - b),
                })
              }
            >
              {label(d).slice(0, 3)}
              <b>{+d.slice(-2)}</b>
            </button>
          );
        })}
      </div>
      <label>
        Existing study plan
        <select
          value={s.policy}
          onChange={(e) =>
            edit({ policy: e.target.value as Proposal["policy"] })
          }
        >
          <option value="add">Keep plan and add study</option>
          <option value="replace">Replace study in this proposal</option>
        </select>
      </label>
      <div className="ss-two">
        {field("study", "Study min / selected day")}
        <label>
          Execution source
          <select
            value={s.rate === null ? "history" : "custom"}
            onChange={(e) =>
              edit({ rate: e.target.value === "history" ? null : 80 })
            }
          >
            <option value="custom">My assumption</option>
            <option value="history">Historical rate</option>
          </select>
        </label>
      </div>
      <input
        aria-label="Daily study slider"
        type="range"
        min="0"
        max="1440"
        step="15"
        value={s.study || 0}
        onChange={(e) => edit({ study: +e.target.value })}
      />
      {s.rate !== null ? (
        <div className="ss-rate">
          {field("rate", "Execution %", 100)}
          <input
            aria-label="Execution slider"
            type="range"
            min="0"
            max="100"
            value={s.rate || 0}
            onChange={(e) => edit({ rate: +e.target.value })}
          />
        </div>
      ) : (
        <p>
          Uses matched positive study plans from the prior 28 dates. With fewer
          than seven pairs or no recent pair, completion stays unknown.
        </p>
      )}
      <label>
        Study goal
        <select
          value={s.target === null ? "linked" : "custom"}
          onChange={(e) =>
            edit(
              e.target.value === "linked"
                ? {
                    target: null,
                    start: today,
                    ...horizon(7 - ((new Date(today).getUTCDay() + 6) % 7)),
                  }
                : { target: 1200 },
            )
          }
        >
          <option value="custom">Proposed period target</option>
          <option value="linked">Current weekly study goal</option>
        </select>
      </label>
      <div className="ss-two">
        {s.target !== null ? (
          field("target", "Target minutes", 10080, 1)
        ) : (
          <small>
            Uses recorded progress through today and the current weekly goal.
            Keep the period within this week.
          </small>
        )}
        <label>
          Due by end of
          <select
            value={s.deadline}
            onChange={(e) => edit({ deadline: +e.target.value })}
          >
            {indexes.map((i) => (
              <option value={i + 1} key={i}>
                {label(advance(start, i))}
              </option>
            ))}
          </select>
        </label>
      </div>
      <details open>
        <summary>Daily time budget</summary>
        <div className="ss-two">
          {field("available", "Available min")}
          {field("fixed", "Fixed min")}
          {field("rest", "Protected rest min")}
          {field("personal", "Personal min")}
          {field("opening", "Window start min", 1439)}
          {field("closing", "Window end min", 1440, 1)}
          {field("spare", "Preferred free min")}
          {field("task", "Extra task min")}
          <label>
            Daily task category
            <select
              value={s.category}
              onChange={(e) =>
                edit({ category: e.target.value as Proposal["category"] })
              }
            >
              {[
                "projects",
                "work",
                "college",
                "travel",
                "exercise",
                "personal",
                "rest",
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        </div>
        <p>
          Minutes from midnight UTC, ending at 1440. Availability includes
          commitments and protected time. For today, enter remaining amounts.
          Daily task minutes are your estimate.
        </p>
      </details>
      <details>
        <summary>Timed commitments and tasks · {s.blocks.length}</summary>
        <p>
          Extra blocks use UTC minutes from midnight. Split overnight events.
          Enter each commitment only once.
        </p>
        {s.blocks.map((b, i) => (
          <div key={i} className="ss-two ss-block">
            <label>
              Day
              <select
                value={b.offset}
                onChange={(e) => changeBlock(i, { offset: +e.target.value })}
              >
                {indexes.map((j) => (
                  <option key={j} value={j}>
                    {label(advance(start, j))}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Type
              <select
                value={b.kind}
                onChange={(e) =>
                  changeBlock(i, { kind: e.target.value as typeof b.kind })
                }
              >
                <option value="fixed">Fixed</option>
                <option value="study">Study</option>
                <option value="task">Task</option>
              </select>
            </label>
            <NumberField
              title="Start minute"
              value={b.at}
              set={(at) => changeBlock(i, { at })}
              max={1439}
            />
            <NumberField
              title="Duration min"
              value={b.minutes}
              min={1}
              set={(minutes) => changeBlock(i, { minutes })}
            />
            <button
              onClick={() =>
                edit({ blocks: s.blocks.filter((_, j) => j !== i) })
              }
            >
              Remove block
            </button>
          </div>
        ))}
        <button
          disabled={s.blocks.length >= 12}
          onClick={() =>
            edit({
              blocks: [
                ...s.blocks,
                { kind: "fixed", at: 540, minutes: 60, offset: 0 },
              ],
            })
          }
        >
          <Plus size={14} /> Add block
        </button>
      </details>
      <details>
        <summary>Uncertainty experiment</summary>
        <p>
          Optional hypothetical range. A single random execution rate applies to
          all study days in each trial. Both bounds are required.
        </p>
        <div className="ss-two">
          {(["low", "high"] as const).map((k) => (
            <NumberField
              key={k}
              title={k === "low" ? "Minimum %" : "Maximum %"}
              max={100}
              optional
              value={s[k]}
              set={(v) => edit({ [k]: Number.isNaN(v) ? null : v })}
            />
          ))}
          {field("iterations", "Trials · 0 is off", 5000)}
          {field("seed", "Seed", 2147483647)}
        </div>
      </details>
      <details>
        <summary>Sensitivity and disruption</summary>
        <div className="ss-two">
          <label>
            Vary one input
            <select
              value={s.axis}
              onChange={(e) =>
                edit({
                  axis: e.target.value as Proposal["axis"],
                  change:
                    e.target.value === "days"
                      ? -1
                      : e.target.value === "rate"
                        ? 5
                        : 30,
                })
              }
            >
              {Object.entries(axes).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {field("change", "Change by", 1440, -1440)}
        </div>
        <label>
          Disruption
          <select
            value={s.shock}
            onChange={(e) =>
              edit({ shock: e.target.value as Proposal["shock"] })
            }
          >
            {Object.entries(shocks).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {["loss", "commitment"].includes(s.shock) &&
          field("loss", "Minutes lost or added")}
      </details>
    </div>
  );
}
type Result = SimulationReport["results"][number];
const colors = [
  "#9172ee",
  "#36bda5",
  "#5b9edb",
  "#e3a750",
  "#d478ad",
  "#779097",
];
function Allocation({ s, v }: { s: Proposal; v?: Result }) {
  const b = v?.base;
  const proposed = s.study * s.days.length;
  const capacity =
    b?.totals.capacity ??
    s.length * Math.min(s.available, s.closing - s.opening);
  const tasks = b
    ? b.totals.other + b.totals.task
    : s.task * s.length +
      s.blocks
        .filter((k) => k.kind === "task")
        .reduce((a, k) => a + k.minutes, 0);
  const timed = s.blocks
    .filter((k) => k.kind === "study")
    .reduce((a, k) => a + k.minutes, 0);
  const study = b?.totals.study ?? proposed + timed;
  const protection = b?.totals.protected ?? (s.rest + s.personal) * s.length;
  const fixed = b?.totals.fixed ?? s.fixed * s.length;
  const free =
    b?.totals.free ??
    Math.max(0, capacity - tasks - study - protection - fixed);
  const over =
    b?.totals.over ??
    Math.max(0, tasks + study + protection + fixed - capacity);
  const parts = [
    ["Study", study],
    ["Unallocated", free],
    ["Protected", protection],
    ["Fixed", fixed],
    ["Other tasks", tasks],
  ] as const;
  const total = parts.reduce((a, [, n]) => a + n, 0);
  let end = 0;
  const slices = parts
    .map(([, n], i) => {
      const begin = end;
      end += (n / Math.max(1, total)) * 100;
      return colors[i] + " " + begin + "% " + end + "%";
    })
    .join(",");
  return (
    <Panel className="ss-budget">
      <SectionHeader
        title={b ? "Time budget" : "Draft allocation"}
        icon={Clock3}
      >
        <small>
          {s.length} days · {time(capacity)} capacity
        </small>
      </SectionHeader>
      <div className="ss-ringrow">
        <div
          className="ss-ring"
          key={total + ":" + study}
          style={{
            background: total
              ? "conic-gradient(" + slices + ")"
              : "var(--os-border)",
          }}
        >
          <div>
            <strong>{time(over || free)}</strong>
            <small>{over ? "Over budget" : "Unallocated"}</small>
          </div>
        </div>
        <div>
          {parts.map(([name, n], i) => (
            <div className="ss-legend" key={name}>
              <i style={{ background: colors[i] }} />
              {name}
              <b>{time(n)}</b>
            </div>
          ))}
        </div>
      </div>
      <p>
        {b
          ? "The ring shows allocations plus unused time. Overruns are included in allocations. Spare time on another day cannot offset a collision."
          : "Provisional totals from your inputs. Run to include existing plans, elapsed time, timed commitments and daily limits."}
      </p>
      {b && (
        <>
          <div className="ss-metrics">
            <div>
              Flexible before additions
              <strong>{time(b.totals.flexible)}</strong>
            </div>
            <div>
              Existing study kept<strong>{time(b.totals.kept)}</strong>
            </div>
            <div>
              Proposed study<strong>{time(b.totals.proposed)}</strong>
            </div>
          </div>
          <details>
            <summary>Inspect daily budgets</summary>
            {b.days.map((d) => (
              <div className="ss-daily" key={d.day}>
                <div className="ss-head">
                  <b>{label(d.day)}</b>
                  <strong>
                    {d.over
                      ? minutes(d.over) + " over"
                      : minutes(d.free) + " free"}
                  </strong>
                </div>
                <p>
                  {d.elapsed} elapsed · {d.window} in window · {d.capacity}{" "}
                  available · {d.protected} protected · {d.fixed} fixed
                </p>
                <p>
                  Existing study {d.existing} · kept {d.kept} · extra study{" "}
                  {d.proposed} · saved other {d.other} · proposed tasks {d.task}{" "}
                  min
                </p>
              </div>
            ))}
          </details>
        </>
      )}
    </Panel>
  );
}
function Results({
  report: r,
  s,
  v,
}: {
  report: SimulationReport;
  s: Proposal;
  v: Result;
}) {
  const { base: b, uncertainty: u, sensitivity: t, disruption: q } = v;
  const maxBand = u ? Math.max(1, u.study.p90, u.shortfall.p90) : 1;
  const last = b.days.at(-1)!;
  const max = Math.max(1, b.target, last.progress ?? 0);
  const row = (title: string, x: typeof q) => (
    <div className="ss-daily">
      <b>{title}</b>
      <p>
        {x.feasible ? "Capacity fits" : x.violations + " conflicts"} ·{" "}
        {time(x.capacity)} capacity · {time(x.free)} spare · {time(x.over)} over
      </p>
      <p>
        Study by deadline {time(x.planned)} · estimate {minutes(x.completed)} ·
        gap {minutes(x.shortfall)}
      </p>
      <p>
        Change in completion {minutes(x.change)} · change in gap{" "}
        {minutes(x.gapChange)}
      </p>
    </div>
  );
  return (
    <>
      <Panel className="ss-result">
        <SectionHeader title="Study projection" icon={ChartNoAxesCombined} />
        <div className="ss-head">
          <strong className={b.feasible ? "ss-good" : "ss-warn"}>
            {b.feasible
              ? "Fits the stated budget"
              : b.violations + " hard constraints violated"}
          </strong>
          <small>
            {b.aligned} of {s.length} days meet spare-time preference
          </small>
        </div>
        {b.expired && <p className="ss-warn">The deadline has passed.</p>}
        {b.days
          .filter((d) => d.hard.length)
          .map((d) => (
            <p className="ss-warn" key={d.day}>
              {label(d.day)} · {d.hard.join(", ")}
              {d.over > 0 && " by " + minutes(d.over)}
            </p>
          ))}
        {!b.feasible && (
          <p>
            These numbers describe the request before resolving conflicts. No
            allocations were reduced or moved.
          </p>
        )}
        <div className="ss-metrics">
          <div>
            Due study<strong>{time(b.due)}</strong>
          </div>
          <div>
            Estimated study<strong>{time(b.completed)}</strong>
          </div>
          <div>
            Goal shortfall<strong>{time(b.shortfall)}</strong>
          </div>
        </div>
        <div className="ss-head">
          <small>
            {s.target === null
              ? "Weekly recorded · " + time(b.observed)
              : "New target · starts at zero"}
          </small>
          <small>Target {time(b.target)}</small>
        </div>
        {b.completed === null ? (
          <p>
            Not enough adherence evidence. Enter your own execution rate to
            estimate completion.
          </p>
        ) : (
          <>
            {b.days.map((d) => (
              <div className="ss-track" key={d.day}>
                <small>{label(d.day)}</small>
                <div>
                  <i style={{ width: (b.observed / max) * 100 + "%" }} />
                  <i
                    style={{
                      width:
                        (Math.max(0, (d.progress ?? 0) - b.observed) / max) *
                          100 +
                        "%",
                    }}
                  />
                </div>
                <b>{time(d.progress)}</b>
              </div>
            ))}
            <small>
              Teal · recorded prefix　 Violet · estimated progress through
              deadline
            </small>
          </>
        )}
        <p>
          {b.rate === null ? "Rate unknown" : b.rate + "% execution"} ·{" "}
          {time(b.minutesLeft)} calendar time to deadline.{" "}
          {b.shortfall === 0
            ? "The estimate reaches the target under these assumptions."
            : "A gap reflects only the selected assumptions."}
        </p>
        {b.days.some((d) => d.beyond) && (
          <p className="ss-warn">
            At least one daily study allocation exceeds the recorded maximum of{" "}
            {minutes(r.maxStudy)}.
          </p>
        )}
      </Panel>
      <Panel>
        <SectionHeader
          title="Sensitivity and disruption"
          icon={SlidersHorizontal}
        />
        {t ? (
          row(axes[t.axis] + " · " + t.before + " → " + t.after, t.result)
        ) : (
          <p>
            The requested change is zero, outside the valid range or lacks a
            starting value.
          </p>
        )}
        {row(shocks[s.shock], q)}
        <small>
          Each change is separate. Values are relative to the original scenario.
          No tasks were moved.
        </small>
      </Panel>
      <Panel>
        <SectionHeader title="Outcome distribution" />
        {!u ? (
          <p>
            {!b.feasible
              ? "Resolve hard constraints before sampling."
              : "Enter both hypothetical rate bounds and a positive trial count to explore uncertainty."}
          </p>
        ) : (
          <>
            <div className="ss-metrics">
              <div>
                Mean study<strong>{time(u.study.mean)}</strong>
              </div>
              <div>
                Median<strong>{time(u.study.median)}</strong>
              </div>
              <div>
                Target reached
                <strong>
                  {u.hits} / {u.iterations}
                </strong>
              </div>
            </div>
            {(["study", "shortfall"] as const).map((k) => (
              <div className="ss-daily" key={k}>
                <b>
                  {k === "study" ? "Study by deadline" : "Shortfall"} · 10th to
                  90th percentile
                </b>
                <div className="ss-band">
                  <i
                    style={{
                      left: (u[k].p10 / maxBand) * 100 + "%",
                      width: ((u[k].p90 - u[k].p10) / maxBand) * 100 + "%",
                    }}
                  />
                </div>
                <p>
                  {minutes(u[k].p10)} – {minutes(u[k].p90)} · median{" "}
                  {minutes(u[k].median)} · mean {minutes(u[k].mean)}
                </p>
              </div>
            ))}
            <p>
              {u.iterations} trials · seed {u.seed} · {s.low}–{s.high}% uniform
              execution shared across days. Counts are hypothetical scenario
              frequencies. Real-world probabilities are unverified.
            </p>
          </>
        )}
      </Panel>
      <Panel>
        <details>
          <summary>Evidence and limitations</summary>
          <p>
            {r.source} · UTC cutoff {r.asOf} · Features {r.feature} · Simulation{" "}
            {r.version}
          </p>
          <p>
            Rate source ·{" "}
            {s.rate === null ? "Historical attainment" : "User assumption"}.{" "}
            {r.matched} matched dates in 28 ·{" "}
            {r.rate === null
              ? "historical rate unavailable"
              : r.rate + "% historically"}
            . Zero minutes count. Missing entries are unknown.
          </p>
          {s.target === null && r.goal && (
            <p>
              Weekly study goal effective {r.goal.effective} · {r.goal.measured}{" "}
              measured days. Earlier missing days may understate progress.
            </p>
          )}
          <p>
            Phase 5 reference · {r.baseline}. Historical comparisons only. The
            scenario uses your allocations and rate. No learned forecast or
            causal effect is assumed.
          </p>
          {b.days
            .filter((d) => d.baseline !== null)
            .map((d) => (
              <p key={d.day}>
                {d.day} · baseline {minutes(d.baseline)} vs {minutes(d.study)}{" "}
                requested
              </p>
            ))}
          {!b.days.some((d) => d.baseline !== null) && (
            <p>No eligible reference within the next three dates.</p>
          )}
          <p>
            Untimed work has duration only. The budget reserves the greater of
            planned sleep and protected rest, plus personal time. Saved workout
            and task durations are reserved conservatively. Distance and undated
            commitments cannot establish time use. Additional task minutes are
            user estimates.
          </p>
          <p>
            Preview only · no schedule changes or automatic recovery. Saved
            versions retain numeric references. Worker artifacts stay temporary.
          </p>
        </details>
      </Panel>
    </>
  );
}
export default function SimulationStudio() {
  const [today, setToday] = useState("");
  const [items, setItems] = useState<Snapshot[]>([]);
  const [list, setList] = useState<Proposal[]>([]);
  const [index, choose] = useState(0);
  const [report, setReport] = useState<SimulationReport | null>(null);
  const [selected, saveId] = useState("");
  const [busy, work] = useState(false);
  const [message, notify] = useState("");
  const [error, fail] = useState("");
  const [archive, inspect] = useState<Snapshot | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const d = iso();
    const timer = setTimeout(() => {
      setToday(d);
      setList([initial(advance(d, 1))]);
    }, 0);
    fetch(api, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw Error();
        setItems((await res.json()).items);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail("Saved scenarios unavailable.");
      });
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);
  const s = list[index];
  const v = report?.results.find((r) => r.key === s?.key);
  const parsed = draftSchema.safeParse({ version: "6.0", proposals: list });
  const invalid = !parsed.success
    ? parsed.error.issues[0]?.message
    : list.some((p) => p.start < today || p.start > advance(today, 28))
      ? "Pick a start within the next 28 days."
      : list.some(
            (p) =>
              p.target === null &&
              advance(p.start, p.length - 1) >
                advance(today, (7 - new Date(today).getUTCDay()) % 7),
          )
        ? "Keep linked dates within this UTC week or choose a proposed target."
        : "";
  function reset() {
    setReport(null);
    notify("");
    fail("");
    inspect(null);
  }
  function edit(p: Partial<Proposal>) {
    reset();
    setList(list.map((x, i) => (i === index ? { ...x, ...p } : x)));
  }
  function add(copy: Proposal) {
    reset();
    saveId("");
    const key = ["A", "B", "C"].find((k) => list.every((p) => p.key !== k))!;
    setList([...list, { ...copy, key }]);
    choose(list.length);
  }
  async function send(action: "run" | "save" | "delete", id?: string) {
    work(true);
    fail("");
    notify("");
    if (action !== "delete") setReport(null);
    try {
      const res = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "delete"
            ? { action, id }
            : {
                action,
                version: "6.0",
                proposals: action === "save" ? [s] : list,
                id,
              },
        ),
      });
      const body = await res.json();
      if (!res.ok) throw Error(body.error ?? "Studio unavailable. Try again.");
      if (action === "delete") {
        setItems(body.items);
        inspect(null);
        if (selected === id) saveId("");
        notify("Saved scenario deleted.");
        return;
      }
      if (action === "save") {
        const library = await fetch(api, { cache: "no-store" });
        if (!library.ok) throw Error("Saved. Reload to retrieve the library.");
        setItems((await library.json()).items);
        saveId(body.saved);
        notify("Scenario saved. The schedule is unchanged.");
        if (list.length === 1) setReport(body.report);
        else {
          setReport(null);
          notify(
            "Selected scenario saved. Run comparison to refresh all alternatives.",
          );
        }
      } else {
        setReport(body.report);
        notify("Simulation complete. No changes to your schedule.");
      }
    } catch (e) {
      fail((e as Error).message || "Studio unavailable.");
    } finally {
      work(false);
    }
  }
  function open(item: Snapshot) {
    reset();
    saveId(item.id);
    choose(0);
    setList([{ ...item.input, key: "A" }]);
    notify("Loaded saved assumptions. Run again to use current records.");
  }
  return (
    <Workspace className="ss">
      <header className="ss-hero">
        <Image
          unoptimized
          src="/aurora/simulation.webp"
          width={162}
          height={162}
          alt=""
        />
        <div className="os-kicker">Personal intelligence · What if</div>
        <h1>Simulation Studio</h1>
        <p>Test a routine, compare trade-offs and check whether it fits.</p>
        <a href="#saved-scenarios">
          <Archive size={15} /> Saved scenarios · {items.length}
        </a>
      </header>
      {!s ? (
        <p role="status">Opening Studio…</p>
      ) : (
        <>
          <fieldset disabled={busy}>
            <section className="ss-tools">
              <div className="ss-head">
                <div className="ss-buttons">
                  {list.map((p, i) => (
                    <button
                      key={p.key}
                      aria-pressed={index === i}
                      onClick={() => {
                        choose(i);
                        saveId("");
                        notify("");
                      }}
                    >
                      {p.key} · {p.name || "Untitled"}
                    </button>
                  ))}
                  {list.length < 3 && (
                    <button
                      onClick={() =>
                        add({ ...s, name: "Alternative " + list.length })
                      }
                    >
                      <Plus size={15} />
                      Add alternative
                    </button>
                  )}
                </div>
                <div className="ss-buttons">
                  <button disabled={!!invalid} onClick={() => send("save")}>
                    <Save size={15} />
                    Save copy
                  </button>
                  {selected && (
                    <button
                      disabled={!!invalid}
                      onClick={() => send("save", selected)}
                    >
                      Update saved
                    </button>
                  )}
                  <button
                    className="ss-run"
                    disabled={!!invalid}
                    onClick={() => send("run")}
                  >
                    <Play size={15} />
                    {list.length > 1 ? "Run comparison" : "Run simulation"}
                  </button>
                </div>
              </div>
              <div
                role="status"
                className="ss-feedback"
                key={message || error || String(busy)}
              >
                {busy
                  ? "Calculating and checking records…"
                  : invalid ||
                    error ||
                    message ||
                    "Editable example · all values are assumptions until you run."}
              </div>
            </section>
            {report && (
              <div className="ss-head ss-meta">
                <b>
                  {report.source === "synthetic"
                    ? "Synthetic demonstration"
                    : "User-entered records"}{" "}
                  · hypothetical results
                </b>
                <small>As of {report.asOf.slice(0, 16)} UTC</small>
              </div>
            )}
            {report && report.results.length > 1 && (
              <Panel>
                <SectionHeader title="Scenario comparison" icon={GitBranch} />
                <div className="ss-compare">
                  {report.results.map((r, i) => (
                    <section key={r.key}>
                      <b>{list[i].name}</b>
                      <p>
                        {r.comparable
                          ? "Same target and dates"
                          : "Different period or goal · separate results only"}
                      </p>
                      <h3>{time(r.base.completed)} estimated</h3>
                      <p>
                        {time(r.base.observed)} recorded toward{" "}
                        {time(r.base.target)} ·{" "}
                        {r.base.feasible
                          ? "Fits the budget"
                          : "Unresolved constraints"}
                      </p>
                      {r.comparable && r.base.completed !== null && (
                        <div className="ss-band">
                          <i
                            style={{
                              width:
                                (100 * (r.base.completed ?? 0)) /
                                  Math.max(
                                    1,
                                    ...report.results
                                      .filter((x) => x.comparable)
                                      .map((x) => x.base.completed ?? 0),
                                  ) +
                                "%",
                            }}
                          />
                        </div>
                      )}
                      <p>
                        {time(r.base.due)} due · {time(r.base.shortfall)}{" "}
                        shortfall
                      </p>
                      <p>
                        {time(r.base.totals.capacity)} capacity ·{" "}
                        {time(r.base.totals.free)} spare ·{" "}
                        {time(r.base.totals.over)} over
                      </p>
                      <p>
                        {r.base.violations} violations · spare preference{" "}
                        {r.base.aligned}/{list[i].length} days
                      </p>
                      <p>
                        {r.uncertainty
                          ? "P10–90 " +
                            minutes(r.uncertainty.study.p10) +
                            " – " +
                            minutes(r.uncertainty.study.p90)
                          : "No sampling range"}
                      </p>
                    </section>
                  ))}
                </div>
              </Panel>
            )}
            <div className="ss-layout">
              <Panel className="ss-builder">
                <SectionHeader
                  title="Scenario builder"
                  icon={SlidersHorizontal}
                >
                  {list.length > 1 && (
                    <button
                      onClick={() => {
                        reset();
                        setList(list.filter((_, i) => i !== index));
                        choose(0);
                        saveId("");
                      }}
                    >
                      Remove draft
                    </button>
                  )}
                </SectionHeader>
                <div className="ss-buttons ss-examples">
                  <button
                    onClick={() =>
                      edit({
                        study: 0,
                        policy: "add",
                        name: "Existing plans",
                        rate: null,
                        task: 0,
                        blocks: [],
                      })
                    }
                  >
                    Existing plans
                  </button>
                  <button
                    onClick={() =>
                      edit({
                        study: 120,
                        rate: 80,
                        name: "Balanced week",
                        task: 0,
                      })
                    }
                  >
                    Balanced
                  </button>
                  <button
                    onClick={() =>
                      edit({
                        study: 60,
                        rate: 80,
                        category: "projects",
                        task: 90,
                        name: "Project focus",
                      })
                    }
                  >
                    Project focus
                  </button>
                </div>
                <p>
                  Templates change proposed minutes and rate. Check all inputs
                  before running.
                </p>
                <MemoryTools
                  key={s.start + s.key}
                  day={s.start}
                  length={s.length}
                  simulation={(topic, v) =>
                    edit(
                      topic === "Study block"
                        ? { study: v }
                        : { personal: Math.max(s.personal, v) },
                    )
                  }
                />
                <Builder s={s} edit={edit} today={today} />
                <button
                  className="ss-run"
                  disabled={!!invalid}
                  onClick={() => send("run")}
                >
                  Calculate results <ChevronRight size={16} />
                </button>
              </Panel>
              <div
                className="ss-output"
                key={s.key + (report?.asOf ?? "draft")}
              >
                {!invalid && <Allocation s={s} v={v} />}
                {report && v ? (
                  <Results s={s} v={v} report={report} />
                ) : (
                  <Panel className="ss-guide">
                    <SectionHeader title="Explore a change" icon={GitBranch} />
                    <p>
                      Run this draft for a day-by-day budget and study
                      projection. Add an alternative to compare routines side by
                      side.
                    </p>
                    <p>
                      For a disruption, try losing two hours on the first day.
                      For an uncertainty experiment, supply your own rate range
                      and trial count.
                    </p>
                  </Panel>
                )}
              </div>
            </div>
            <Panel className="ss-saved">
              <div id="saved-scenarios" />
              <SectionHeader title="Saved scenarios" icon={Archive} />
              {!items.length && (
                <p>
                  Save a draft to keep its inputs, source and calculated results
                  here.
                </p>
              )}
              {items.map((item) => (
                <div className="ss-daily" key={item.id}>
                  <div className="ss-head">
                    <b>{item.input.name}</b>
                    <small>
                      {item.stale ? "Stale · rerun required" : "Saved snapshot"}{" "}
                      · {item.source} · {item.asOf.slice(0, 16)} UTC
                    </small>
                  </div>
                  <div className="ss-buttons">
                    <button onClick={() => open(item)}>Edit saved</button>
                    {!item.stale && item.report ? (
                      <Link
                        className="os-text-link"
                        href={
                          "/planner?optimize=1&scenario=" +
                          item.id +
                          "&date=" +
                          item.input.start +
                          "&span=" +
                          item.input.length
                        }
                      >
                        Optimize scenario
                      </Link>
                    ) : (
                      <small>Update saved to optimize.</small>
                    )}
                    <button
                      disabled={list.length >= 3}
                      onClick={() => add(item.input)}
                    >
                      Add to comparison
                    </button>
                    <button
                      onClick={() =>
                        inspect(archive?.id === item.id ? null : item)
                      }
                    >
                      View snapshot
                    </button>
                    <button
                      onClick={() => {
                        if (confirm("Delete this saved scenario?"))
                          void send("delete", item.id);
                      }}
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </div>
                  {archive?.id === item.id &&
                    (item.report ? (
                      <Results
                        s={item.input}
                        v={item.report.results[0]}
                        report={item.report}
                      />
                    ) : (
                      <p>
                        Source records were deleted. Only proposed inputs
                        remain.
                      </p>
                    ))}
                </div>
              ))}
            </Panel>
          </fieldset>
        </>
      )}
    </Workspace>
  );
}
