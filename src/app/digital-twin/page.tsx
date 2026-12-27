"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useId } from "react";
import {
  RefreshCw,
  ArrowUpRight,
  Layers,
  ScanLine,
  ChartSpline,
  ChevronRight,
  BookOpen,
  X,
} from "lucide-react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Drawer, Button } from "@/components/ui/Controls";
import {
  Panel,
  Workspace,
  SectionHeader,
  Feedback,
} from "@/components/ui/Workspace";
import type { ProfileView } from "@/lib/intelligence";
import type { Finding, Metric, Twin } from "@/lib/twinContract";
import "./twin.css";

const dimensions = [
  "study",
  "planning",
  "habits",
  "focus",
  "sleep",
  "exercise",
  "goals",
  "recovery",
] as const;
const labels = {
  insufficient: "Not enough data",
  association: "Exploratory association",
  difference: "Historical difference",
  inconclusive: "Inconclusive",
};
const states = {
  empty: "No records",
  available: "Observations available",
  insufficient: "Limited evidence",
  stale: "Stale profile",
  invalid: "Review needed",
};
function display(value: number | null, unit: string) {
  return value === null ? "—" : value + (unit === "%" ? "" : " ") + unit;
}

function StudyChart({ twin }: { twin: Twin }) {
  const id = useId();
  const [view, choose] = useState("Daily");
  const weekly = view === "Weekdays";
  const measured = twin.trend.some((d) => d.value !== null);
  return (
    <Panel className="dt-chart os-stack">
      <SectionHeader title="Study rhythm" icon={ChartSpline}>
        <div className="dt-options">
          {["Daily", "Weekdays"].map((k) => (
            <button key={k} aria-pressed={view === k} onClick={() => choose(k)}>
              {k}
            </button>
          ))}
        </div>
      </SectionHeader>
      {weekly ? (
        <div className="dt-days">
          {twin.weekdays.map((d) => (
            <div key={d.label}>
              <strong>{d.label}</strong>
              <span>
                <i
                  style={{
                    width:
                      (100 * (d.value ?? 0)) /
                        Math.max(1, ...twin.weekdays.map((w) => w.value ?? 0)) +
                      "%",
                  }}
                />
              </span>
              <b>{display(d.value, "min")}</b>
              <small>
                {d.n}/{d.possible} days
              </small>
            </div>
          ))}
        </div>
      ) : measured ? (
        <figure aria-label="Study minutes over the last 30 days">
          <div className="dt-plot">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <ComposedChart
                data={twin.trend}
                margin={{ top: 12, left: 0, right: 15, bottom: 0 }}
              >
                <defs>
                  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="var(--os-primary)" stopOpacity=".32" />
                    <stop
                      offset="1"
                      stopColor="var(--os-primary)"
                      stopOpacity=".01"
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--os-border)"
                  strokeDasharray="3 4"
                />
                <XAxis
                  dataKey="day"
                  tickFormatter={(d) => d.slice(5)}
                  stroke="var(--os-muted)"
                  fontSize={11}
                  minTickGap={22}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  width={35}
                  axisLine={false}
                  tickLine={false}
                  fontSize={11}
                  stroke="var(--os-muted)"
                />
                <Tooltip
                  isAnimationActive={false}
                  contentStyle={{
                    background: "var(--os-surface)",
                    borderColor: "var(--os-border)",
                    borderRadius: 12,
                  }}
                />
                <Area
                  dataKey="value"
                  name="Recorded"
                  unit=" min"
                  strokeWidth={2}
                  stroke="var(--os-primary)"
                  fill={"url(#" + id + ")"}
                  dot={{ r: 2 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
                <Line
                  dataKey="mean"
                  name="7-day mean"
                  unit=" min"
                  stroke="var(--os-intel)"
                  strokeWidth={2}
                  dot={false}
                  strokeDasharray="5 4"
                  isAnimationActive={false}
                  connectNulls={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <figcaption>
            <span>━ Recorded minutes</span> <span>┄ 7-day mean</span>
          </figcaption>
          <p>
            Last 30 dates · A mean needs five measured days in seven. Gaps are
            missing records.
          </p>
          <details>
            <summary>Inspect daily values</summary>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Minutes</th>
                  <th>Mean</th>
                  <th>Days</th>
                </tr>
              </thead>
              <tbody>
                {twin.trend.map((d) => (
                  <tr key={d.day}>
                    <td>{d.day}</td>
                    <td>{d.value ?? "—"}</td>
                    <td>{d.mean ?? "—"}</td>
                    <td>{d.n}/7</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </figure>
      ) : (
        <p>
          No measured study time in the last 30 days. Zero minutes counts as a
          record.
        </p>
      )}
      {weekly && (
        <p>
          Daily mean in minutes across the selected range. Counts show measured
          and possible dates.
        </p>
      )}
    </Panel>
  );
}

type Evidence = Metric | Finding;
function EvidenceDrawer({
  item,
  report,
  twin,
  close,
}: {
  item: Evidence;
  report: ProfileView;
  twin: Twin;
  close: () => void;
}) {
  const [limit, show] = useState(30);
  return (
    <Drawer title="Supporting evidence" onClose={close}>
      <div className="dt-proof os-stack">
        <SectionHeader title="Supporting evidence">
          <button
            aria-label="Close evidence"
            className="os-icon"
            onClick={close}
          >
            <X />
          </button>
        </SectionHeader>
        <h3>{item.label}</h3>
        {"statement" in item ? (
          <>
            <p>{item.statement}</p>
            <p>{item.limitation}</p>
          </>
        ) : (
          <>
            <strong>{display(item.value, item.unit)}</strong>
            <p>
              {item.n} observations · {item.days}/{item.span} dates
            </p>
            <p>Latest measure · {item.latest ?? "Unavailable"}</p>
          </>
        )}
        <p>{item.method}</p>
        <p>
          {"start" in item ? item.start : report.start} to{" "}
          {"end" in item ? item.end : report.end} · {report.source} ·{" "}
          {report.quality}
        </p>
        <small>
          {item.id
            .split(".")
            .filter((s) => s.length < 60)
            .join(".")}{" "}
          · Twin {twin.version} · Features {report.version}
        </small>
        <small>
          Cutoff {report.asOf}
          <br />
          Computed {report.computedAt}
        </small>
        <h3>{item.refs.length} supporting records</h3>
        {item.refs
          .slice()
          .reverse()
          .slice(0, limit)
          .map((index) => {
            const source = twin.sources[index];
            return (
              <div className="dt-row" key={index}>
                <small>#{index + 1}</small>
                <span>{source.kind}</span>
                <Link
                  className="os-text-link"
                  href={
                    (source.kind === "goal"
                      ? "/goals"
                      : source.kind === "focus"
                        ? "/focus"
                        : source.kind === "check" || source.kind === "habit"
                          ? "/habits"
                          : source.kind === "plan"
                            ? "/planner"
                            : "/calendar") +
                    "?date=" +
                    source.day
                  }
                >
                  {source.day}
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            );
          })}
        {item.refs.length > limit && (
          <Button tone="secondary" onClick={() => show(limit + 50)}>
            Show more sources
          </Button>
        )}
      </div>
    </Drawer>
  );
}

function Insight({ item, inspect }: { item: Finding; inspect: () => void }) {
  return (
    <details className="dt-insight">
      <summary>
        <span>
          <b>{item.label}</b>
          <small>
            {labels[item.category]} · {item.n} days
          </small>
        </span>
        <strong>
          {item.effect !== null ? display(item.effect, item.unit) : "—"}
        </strong>
        <ChevronRight size={17} />
      </summary>
      <div className="os-stack">
        <p>{item.statement}</p>
        {item.groups.map((g) => (
          <div className="dt-row" key={g.label}>
            <span>{g.label}</span>
            <small>
              {g.n} of {g.possible} days
            </small>
            <b>{display(g.value, item.unit === "pp" ? "%" : item.unit)}</b>
          </div>
        ))}
        <p>
          {item.method} Display threshold · {item.threshold} {item.unit}.
        </p>
        {item.sensitivity && (
          <p>
            Earlier and later half correlations ·{" "}
            {item.sensitivity.map((v) => v ?? "undefined").join(" / ")}
          </p>
        )}
        <p>{item.limitation}</p>
        <Button tone="secondary" onClick={inspect}>
          Inspect evidence
        </Button>
      </div>
    </details>
  );
}

function Explorer({ report, twin }: { report: ProfileView; twin: Twin }) {
  const [dimension, select] = useState<string>("study"),
    [evidence, inspect] = useState<Evidence | null>(null);
  const [category, filter] = useState("Changes");
  const active = twin.metrics.filter((m) => m.dimension === dimension);
  const main = twin.findings.find(
    (i) => i.category === "difference" || i.category === "association",
  );
  return (
    <>
      <div className="dt-split">
        <StudyChart twin={twin} />
        <Panel className="os-stack dt-coverage">
          <SectionHeader icon={ScanLine} title="Observation coverage" />
          <div className="dt-big">
            {report.observed}
            <small> / {report.observed + report.missing} routine days</small>
          </div>
          <div className="dt-track">
            <i style={{ width: report.coverage * 100 + "%" }} />
          </div>
          <div className="dt-row">
            <span>Latest observation</span>
            <b>{twin.latest ?? "None"}</b>
          </div>
          <div className="dt-row">
            <span>Quality</span>
            <b>{report.quality}</b>
          </div>
          <div className="dt-lead">
            <div className="os-kicker">
              {main ? labels[main.category] : "Evidence check"}
            </div>
            <p>
              {main?.statement ??
                "No differences or associations passed the evidence rules. Review the available measurements below."}
            </p>
            {main && (
              <button className="os-text-link" onClick={() => inspect(main)}>
                View supporting evidence <ArrowUpRight size={14} />
              </button>
            )}
          </div>
        </Panel>
      </div>
      <Panel className="os-stack">
        <SectionHeader title="Behavioral dimensions" icon={Layers}>
          <small>Select a metric to inspect its sources</small>
        </SectionHeader>
        <div
          className="dt-options"
          role="group"
          aria-label="Behavioral dimension"
        >
          {dimensions.map((d) => (
            <button
              key={d}
              aria-pressed={dimension === d}
              onClick={() => select(d)}
            >
              {d}
            </button>
          ))}
        </div>
        <div className="dt-metrics" key={dimension}>
          {active.map((m) => (
            <button type="button" key={m.id} onClick={() => inspect(m)}>
              <span>
                {m.label}
                <ChevronRight size={15} />
              </span>
              <strong>
                {m.value === null
                  ? m.state === "empty"
                    ? "Unavailable"
                    : "Insufficient data"
                  : display(m.value, m.unit)}
              </strong>
              <small>
                {m.value === null
                  ? m.method
                  : m.n + " observations · " + m.days + "/" + m.span + " dates"}
              </small>
            </button>
          ))}
        </div>
      </Panel>
      <Panel className="os-stack">
        <SectionHeader title="Pattern explorer" icon={BookOpen} />
        <div className="dt-options">
          {["Changes", "Weekdays vs weekends", "Relationships"].map((k) => (
            <button
              key={k}
              aria-pressed={category === k}
              onClick={() => filter(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <p>
          {category === "Changes"
            ? "Last seven full UTC days versus the previous seven. Today is excluded. Rate differences use percentage points (pp)."
            : category === "Relationships"
              ? "All five checks are shown. Rank correlations (ρ) describe historical pairs, with no claim of cause or future impact."
              : "Monday through Friday compared with Saturday and Sunday across the selected dates."}
        </p>
        <div key={category} className="dt-list">
          {twin.findings
            .filter((f) =>
              category === "Relationships"
                ? f.unit === "ρ"
                : category === "Changes"
                  ? f.unit !== "ρ" && f.id !== "weekpart"
                  : f.id === "weekpart",
            )
            .map((f) => (
              <Insight key={f.id} item={f} inspect={() => inspect(f)} />
            ))}
        </div>
      </Panel>
      <Panel className="os-stack">
        <SectionHeader title="Evidence and limitations" />
        <p>
          Recorded activity only. Missing dates stay unknown. Current plans and
          habit schedules can differ from earlier versions. Subject and habit
          numbers are local to this view.
        </p>
        <p>
          Recovery events and elapsed task times are unavailable. No health
          assessments or forecasts are made.
        </p>
        {report.issues.map((issue) => (
          <p key={issue}>{issue}</p>
        ))}
        <details>
          <summary>Readiness and calculation details</summary>
          <p>
            Profile {twin.version} · Features {report.version} ·{" "}
            {twin.sources.length} accepted sources
          </p>
          {report.tasks.map((task) => (
            <div className="dt-row" key={task.task}>
              <span>{task.task}</span>
              <small>{task.status}</small>
            </div>
          ))}
        </details>
      </Panel>
      {evidence && (
        <EvidenceDrawer
          item={evidence}
          twin={twin}
          report={report}
          close={() => inspect(null)}
        />
      )}
    </>
  );
}
export default function DigitalTwin() {
  const [days, setDays] = useState("30"),
    [attempt, retry] = useState(0),
    [report, setReport] = useState<ProfileView | null>(null),
    [error, fail] = useState("");
  const pending = !error && !report;
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const res = await fetch("/api/intelligence/twin?days=" + days, {
          method: attempt ? "POST" : "GET",
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok)
          throw Error(
            res.status === 413
              ? "Use a shorter range to stay within the local data limit."
              : res.status === 429
                ? "Too many refreshes. Try again in one minute."
                : "The private intelligence service is unavailable. Your routine tools still work.",
          );
        const data = await res.json();
        if (!controller.signal.aborted) setReport(data.report);
      } catch (e) {
        if (!controller.signal.aborted)
          fail(e instanceof Error ? e.message : "Profile unavailable.");
      }
    };
    void load();
    return () => controller.abort();
  }, [attempt, days]);
  function refresh(next = days) {
    setDays(next);
    setReport(null);
    fail("");
    retry((n) => n + 1);
  }
  return (
    <Workspace className="dt">
      <header className="dt-hero">
        <Image
          src="/aurora/twin.webp"
          unoptimized
          loading="eager"
          width={174}
          height={174}
          alt=""
        />
        <div className="os-kicker">Personal intelligence</div>
        <h1>Digital Twin</h1>
        <p>Measured patterns in your recorded routines.</p>
        <div className="actions">
          <select
            aria-label="Observation range"
            value={days}
            onChange={(e) => refresh(e.target.value)}
          >
            {["30", "90", "365", "1100"].map((n) => (
              <option key={n} value={n}>
                Last {n} days
              </option>
            ))}
          </select>
          <Button disabled={pending} onClick={() => refresh()}>
            <RefreshCw size={16} />
            Refresh profile
          </Button>
        </div>
      </header>
      {pending ? (
        <div className="dt-loading">
          <Feedback kind="loading">Building your profile…</Feedback>
        </div>
      ) : error ? (
        <Panel className="os-stack">
          <h2>Profile unavailable</h2>
          <p role="alert">{error}</p>
          <Link className="os-text-link" href="/dashboard">
            Return to Command Center
          </Link>
        </Panel>
      ) : (
        report && (
          <>
            <div className="dt-status" role="status" key={report.computedAt}>
              <strong>
                {report.source === "synthetic"
                  ? "Synthetic demo data"
                  : "User-entered data"}
              </strong>
              <span>
                {report.start} – {report.end}
              </span>
              <span>
                {report.twin ? states[report.twin.state] : "Review needed"}
              </span>
              <span>As of {report.asOf.slice(11, 16)} UTC</span>
            </div>
            {!report.twin ? (
              <Feedback kind="error">
                Review invalid records before calculating a profile.{" "}
                {report.issues.join(" ")}
              </Feedback>
            ) : (
              <>
                {report.twin.state === "empty" && (
                  <Panel>
                    <h2>No history in this range</h2>
                    <Link className="os-text-link" href="/daily-log">
                      Log your first activity →
                    </Link>
                  </Panel>
                )}
                {report.twin.state === "stale" && (
                  <Feedback kind="unavailable">
                    No recent observations in seven days. These results describe
                    older records.
                  </Feedback>
                )}
                {report.quality === "review" && (
                  <Feedback kind="unavailable">
                    Some measurements need review. Disputed sleep or planned
                    minutes are excluded.
                  </Feedback>
                )}
                <Explorer
                  key={report.computedAt}
                  twin={report.twin}
                  report={report}
                />
              </>
            )}
          </>
        )
      )}
    </Workspace>
  );
}
