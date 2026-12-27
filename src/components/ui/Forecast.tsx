"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChartSpline,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import type { Forecast, ForecastAction } from "@/lib/forecastContract";
import "./forecast.css";

type Point = Forecast["daily"][number];
function time(v: number) {
  const n = Math.round(v);
  return n < 60
    ? n + " min"
    : Math.floor(n / 60) + "h" + (n % 60 ? " " + (n % 60) + "m" : "");
}
const pct = (r: number) => Math.round(100 * r) + "%";
const dateLabel = (day: string) =>
  new Date(day).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
  });
async function read(
  action: ForecastAction,
  signal?: AbortSignal,
): Promise<Forecast> {
  const get = action === "forecast";
  const res = await fetch(
    "/api/intelligence/forecast" + (get ? "" : "?action=" + action),
    { method: get ? "GET" : "POST", cache: "no-store", signal },
  );
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "Refresh limit reached. Try again in a minute."
        : res.status === 413
          ? "This workspace exceeds the local calculation limit."
          : "Forecast unavailable. Check the private service and source records. Routine tracking still works.",
    );
  return (await res.json()).report;
}

export function ForecastLink() {
  const [value, set] = useState("Check study forecast");
  return (
    <div className="fc-link">
      <button
        type="button"
        className="os-text-link"
        disabled={value === "Checking…"}
        onClick={async () => {
          set("Checking…");
          try {
            const r = await read("forecast");
            set(
              (r.source === "synthetic" ? "Synthetic · " : "") +
                (r.daily[0]
                  ? "Tomorrow · " + time(r.daily[0].minutes) + " baseline"
                  : "More recent study records needed"),
            );
          } catch {
            set("Forecast unavailable · Retry");
          }
        }}
      >
        {value}
      </button>
      <Link href="/analytics#forecasts" className="os-text-link">
        Forecasts and evidence <ArrowUpRight size={14} />
      </Link>
    </div>
  );
}

function Chart({
  report: r,
  inspect,
  focus,
  day,
}: {
  report: Forecast;
  inspect: string;
  focus: (d: string) => void;
  day: number;
}) {
  const [window, range] = useState(14);
  const observed = r.chart.slice(-window);
  const points = [
    ...observed.map((d) => ({ ...d, pred: null as Point | null })),
    ...r.daily.map((p) => ({
      day: p.day,
      actual: null,
      replay: null,
      pred: p,
    })),
  ];
  const selected =
    points.find((p) => p.day === inspect) ??
    points[window + day] ??
    points[window - 1];
  const ceiling = Math.max(
    60,
    Math.ceil(
      Math.max(
        ...points.flatMap((p) => [
          p.actual ?? 0,
          p.replay ?? 0,
          p.pred?.minutes ?? 0,
          p.pred?.band && p.pred.band.coverage >= 0.8 ? p.pred.band.upper : 0,
        ]),
      ) / 60,
    ) * 60,
  );
  const pos = (i: number) => 4 + (i * 92) / (points.length - 1),
    y = (n: number) => 174 - (148 * n) / ceiling;
  function line(values: (number | null)[]) {
    return values
      .map((v, i) =>
        v === null
          ? ""
          : (values[i - 1] == null ? "M" : "L") + pos(i) * 6 + " " + y(v),
      )
      .join(" ");
  }
  const actual = points.map((p) => p.actual);
  const future = points.map((p, i) =>
    i === window - 1 ? p.actual : (p.pred?.minutes ?? null),
  );
  const hasReplay = points.some((p) => p.replay !== null);
  return (
    <div className="fc-chart">
      <div className="fc-head">
        <strong>Study trajectory</strong>
        <div className="fc-choices">
          {[14, 28].map((n) => (
            <button
              key={n}
              aria-pressed={window === n}
              onClick={() => {
                range(n);
                focus("");
              }}
            >
              {n} days
            </button>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="fc-focus">
        {dateLabel(selected.day)} ·{" "}
        {selected.pred
          ? "Forecast " + time(selected.pred.minutes)
          : selected.actual === null
            ? "No measurement"
            : "Recorded " + time(selected.actual)}
        {selected.replay !== null && " · Replay " + time(selected.replay)}
      </p>
      <div className="fc-plot" key={window}>
        <svg
          viewBox="0 0 600 190"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="fc-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop stopColor="var(--fc-observed)" stopOpacity=".24" />
              <stop
                offset="100%"
                stopColor="var(--fc-observed)"
                stopOpacity="0"
              />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((v) => (
            <path
              key={v}
              d={"M0 " + y(v * ceiling) + "h600"}
              stroke="var(--os-border)"
              strokeDasharray="4 4"
            />
          ))}
          {r.daily.length > 0 && (
            <rect
              x={pos(window - 0.5) * 6}
              y={12}
              width={600 - pos(window - 0.5) * 6}
              height={162}
              rx="7"
              fill="var(--os-intel)"
              opacity=".09"
            />
          )}
          {actual.map((v, i) =>
            v !== null && actual[i + 1] != null ? (
              <path
                key={i}
                d={`M${pos(i) * 6} 174 V${y(v)} L${pos(i + 1) * 6} ${y(actual[i + 1]!)} V174Z`}
                fill="url(#fc-gradient)"
              />
            ) : null,
          )}
          <g
            fill="none"
            strokeWidth="2.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            <path d={line(actual)} stroke="var(--fc-observed)" />
            <path
              d={line(points.map((p) => p.replay))}
              stroke="var(--os-intel)"
              strokeWidth="1.6"
              strokeDasharray="3 5"
            />
            <path
              d={line(future)}
              stroke="var(--os-intel)"
              strokeDasharray="6 5"
            />
            {points.map((p, i) => {
              const b = p.pred?.band;
              return b && b.coverage >= 0.8 ? (
                <path
                  key={p.day}
                  d={`M${pos(i) * 6} ${y(b.lower)} V${y(b.upper)}`}
                  stroke="var(--os-intel)"
                  strokeWidth={9}
                  opacity=".35"
                />
              ) : null;
            })}
          </g>
        </svg>
        {points.map((p, i) => {
          const v = p.pred?.minutes ?? p.actual;
          return (
            <button
              key={p.day}
              className="fc-hit"
              style={{
                left: pos(i) + "%",
                width: 92 / (points.length - 1) + "%",
              }}
              aria-label={
                p.day +
                " " +
                (p.pred ? "forecast " : "observed ") +
                (v === null ? "missing" : time(v))
              }
              onMouseEnter={() => {
                if (!p.pred) focus(p.day);
              }}
              onMouseLeave={() => {
                if (!p.pred) focus("");
              }}
              onFocus={() => focus(p.day)}
              onClick={() => focus(p.day)}
              aria-pressed={selected.day === p.day}
            >
              {v !== null && (
                <i
                  style={{
                    top: y(v) / 1.9 + "%",
                    background: p.pred
                      ? "var(--os-intel)"
                      : "var(--fc-observed)",
                  }}
                />
              )}
            </button>
          );
        })}
        <small>{ceiling / 60}h</small>
      </div>
      <div className="fc-head">
        <small>{dateLabel(points[0].day)}</small>
        <small>{dateLabel(points.at(-1)!.day)}</small>
      </div>
      <div className="fc-legend">
        <span>● Recorded</span>
        {r.daily.length > 0 && <span>◆ Forecast</span>}
        {hasReplay && <span>┄ Historical replay</span>}
        {r.daily.some((p) => p.band && p.band.coverage >= 0.8) && (
          <span>┃ Error range</span>
        )}
      </div>
    </div>
  );
}

function Range({ band }: { band: Point["band"] }) {
  return !band ? (
    <>Range unavailable. At least 40 comparable errors are needed.</>
  ) : (
    <>
      {band.coverage >= 0.8 ? (
        <strong>
          {time(band.lower)} – {time(band.upper)}
        </strong>
      ) : (
        "Range withheld for low coverage."
      )}{" "}
      Historical coverage {pct(band.coverage)} over {band.n} later outcomes.
      Mean width {time(band.width)}. Future coverage can change.
    </>
  );
}
function warning(a: Forecast["alerts"][number]) {
  switch (a.code) {
    case "sparse":
      return (
        a.value +
        " of 28 recent dates have study measurements. At least 14 are needed."
      );
    case "stale":
      return (
        "The latest study entry is " +
        a.value +
        " days old. Check for missing records before relying on a forecast."
      );
    case "adherence drop":
      return (
        "Recorded adherence fell from " +
        a.reference +
        "% to " +
        a.value +
        "% across two weeks. Review any edited plans."
      );
    case "plan gap":
      return (
        "Tomorrow’s plan exceeds the study baseline by " +
        time(a.reference - a.value) +
        ". Compare the plan with your available time."
      );
    case "pace gap":
      return (
        "The goal requires " +
        time(a.reference) +
        " per remaining day, above the past average of " +
        time(a.value) +
        ". Check the recorded progress."
      );
  }
}
function Results({
  report: r,
  run,
  busy,
}: {
  report: Forecast;
  run: (a: ForecastAction) => void;
  busy: boolean;
}) {
  const { goal: g, weekly: w, adherence: a, model: m } = r;
  const [day, select] = useState(0);
  const [inspect, focus] = useState("");
  const p = r.daily[day];
  const measured = r.history.filter((h) => h.actual !== null && h.h === 1);
  return (
    <div className="fc-body">
      <div className="fc-head">
        <span className="fc-tag">
          {r.source === "synthetic"
            ? "Synthetic demonstration"
            : "User-entered history"}
        </span>
        <small>
          {r.n} study dates · {r.origin} UTC
        </small>
      </div>
      {(r.invalidated || r.removed > 0) && (
        <p role="status">
          Changed source records or an invalid model version cleared affected
          results.
        </p>
      )}
      {!p && (
        <div>
          <h3>
            {r.n ? "More recent observations needed" : "No study history yet"}
          </h3>
          <p>
            Record study minutes on 14 of the last 28 dates, including one of
            the last three. A recorded zero counts.
          </p>
          <Link href="/daily-log" className="os-text-link">
            Open daily log <ArrowUpRight size={14} />
          </Link>
        </div>
      )}
      {r.n > 0 && (
        <div className="fc-grid">
          <Chart
            report={r}
            day={day}
            inspect={inspect}
            focus={(d) => {
              focus(d);
              const index = r.daily.findIndex((point) => point.day === d);
              if (index >= 0) select(index);
            }}
          />
          <div className="fc-next">
            {p ? (
              <>
                <div className="fc-head">
                  <strong>{p.h === 1 ? "Tomorrow" : dateLabel(p.day)}</strong>
                  <div className="fc-choices">
                    {r.daily.map((v) => (
                      <button
                        key={v.day}
                        aria-label={"Day " + v.h}
                        aria-pressed={day === v.h - 1}
                        onClick={() => {
                          focus("");
                          select(v.h - 1);
                        }}
                      >
                        +{v.h}
                      </button>
                    ))}
                  </div>
                </div>
                <div key={day} className="fc-value">
                  {time(p.minutes)}
                </div>
                <p>
                  Study baseline ·{" "}
                  {p.peers >= 3
                    ? p.peers + " matching weekdays"
                    : "28-day average"}
                </p>
                <details>
                  <summary>Uncertainty and error</summary>
                  <div>
                    <p>
                      <Range band={p.band} />
                    </p>
                    <p>
                      {p.metrics
                        ? `Replay over ${p.metrics.n} days · mean absolute error ${p.metrics.mae} min · RMSE ${p.metrics.rmse} min · median absolute error ${p.metrics.median} min.`
                        : "No eligible historical replay for this horizon."}
                    </p>
                  </div>
                </details>
              </>
            ) : (
              <strong>Daily baseline unavailable</strong>
            )}
            <div className="fc-week">
              <strong>
                {w
                  ? "Week ending " + dateLabel(w.end) + " · " + time(w.total)
                  : "Weekly estimate unavailable"}
              </strong>
              <p>
                {w
                  ? time(w.observed) +
                    " logged + " +
                    time(w.remaining) +
                    " estimated."
                  : "Requires three complete past weeks and a fully recorded week so far."}
              </p>
              {w && (
                <details>
                  <summary>Weekly evidence</summary>
                  <div>
                    Matching days from the last {Math.min(4, w.weeks)} complete
                    weeks. All {w.weeks} comparable weeks give{" "}
                    {time(w.historical)} including the recorded prefix. Today’s
                    total may change.{" "}
                    {w.metrics &&
                      "Mean absolute error " +
                        w.metrics.mae +
                        " min over " +
                        w.metrics.n +
                        " weeks. "}
                    <Range band={w.band} />
                  </div>
                </details>
              )}
            </div>
          </div>
        </div>
      )}
      <div className="fc-cards">
        <article>
          <small>Weekly study goal</small>
          <strong>{g?.status ?? "No active target"}</strong>
          <p>
            {g
              ? time(g.progress) +
                " of " +
                time(g.target) +
                " on " +
                g.measured +
                " recorded dates. " +
                time(g.gap) +
                " remaining."
              : "Set a weekly study goal to compare progress."}
          </p>
          {g && (
            <details>
              <summary>Pace assumptions</summary>
              <div>
                Effective {g.effective}. {g.days} dates after today.{" "}
                {g.required !== null &&
                  time(g.required) +
                    " needed per day assuming today is complete. "}{" "}
                {g.rate !== null
                  ? "Prior average " +
                    time(g.rate) +
                    " across " +
                    g.n +
                    " days."
                  : "Limited comparison history."}{" "}
                Missing dates and unknown capacity limit this arithmetic check.
              </div>
            </details>
          )}
        </article>
        <article>
          <small>Plan adherence</small>
          <strong>
            {a.ratio === null
              ? "Insufficient evidence"
              : pct(a.ratio) + " baseline"}
          </strong>
          <p>
            {a.plan
              ? "Tomorrow’s plan · " + time(a.plan) + ". "
              : "No positive plan for tomorrow. "}
            {a.n} matched dates in 28 days.
          </p>
          <details>
            <summary>Calculation</summary>
            <div>
              Average of daily study minutes divided by each day’s positive
              plan, capped at 100% per day. Needs seven pairs and one in the
              last week. Edits can change this estimate.
            </div>
          </details>
        </article>
        <article>
          <small>First task tomorrow</small>
          <strong>
            {r.task.minutes
              ? time(r.task.minutes) + " entered"
              : "No elapsed labels"}
          </strong>
          <p>
            {r.task.minutes
              ? "Planner estimate for the first non-break block. "
              : ""}
            No independent task timings are available for learning.
          </p>
        </article>
      </div>
      <section className="fc-warnings">
        <strong>Routine checks</strong>
        {r.alerts.map((v) => (
          <div key={v.code}>
            <TriangleAlert size={16} />
            <p>
              {warning(v)}{" "}
              <small>
                {v.kind} · {v.n} observations · {v.issued.slice(0, 10)}
              </small>
            </p>
          </div>
        ))}
        {!r.alerts.length && (
          <p>
            No supported warning triggered. Unrecorded commitments are unknown.
          </p>
        )}
        <details>
          <summary>Rule thresholds</summary>
          <div>
            These rules flag limited records, a gap of at least 15 minutes
            against tomorrow’s plan, a drop of 15 percentage points in adherence
            with five or more paired dates per week, or a weekly pace above the
            prior mean. No probability is assigned. A plan can change and
            available time is unknown.
          </div>
        </details>
      </section>
      <details>
        <summary>Forecast history · {r.history.length}</summary>
        <div>
          <p>
            Save today’s three baseline estimates for this worker session.
            Results expire after their target date if a measurement is missing.
            Reopening checks outcomes and source changes.
          </p>
          {p && (
            <button disabled={busy} onClick={() => run("issue")}>
              Save forecasts
            </button>
          )}
          {measured.length > 0 && (
            <p>
              Observed next-day outcomes · {measured.length}. Mean absolute
              error{" "}
              {time(
                measured.reduce(
                  (s, h) => s + Math.abs(h.actual! - h.minutes),
                  0,
                ) / measured.length,
              )}
              .
            </p>
          )}
          {r.history.map((h) => (
            <div className="fc-history" key={h.issued + h.day}>
              <span>
                {h.day} · {time(h.minutes)}
              </span>
              <span>
                {h.actual === null ? h.status : "Logged " + time(h.actual)}
              </span>
              <small>
                {h.model} · issued {h.issued.slice(0, 16)} UTC · +{h.h}d
              </small>
            </div>
          ))}
        </div>
      </details>
      <details>
        <summary>Model and prediction evidence</summary>
        <div>
          <p>
            {p
              ? "Statistical baseline · " + p.method
              : "No active daily forecast"}{" "}
            ·{" "}
            {r.source === "synthetic"
              ? "Synthetic research only"
              : "Personal validation unavailable"}
          </p>
          <p>
            Generated {r.generated.slice(0, 19)} UTC. Data cutoff{" "}
            {r.asOf.slice(0, 19)} UTC.{" "}
            {r.first && "Study entries from " + r.first + " to " + r.last + "."}{" "}
            Only measured minutes count. At least three matching weekdays are
            required for the weekday mean. Otherwise the recent mean uses up to
            28 dates.
          </p>
          <p>
            Replays use versions available at earlier cutoffs. Backfilled
            entries can leave gaps. Error ranges use the earlier absolute errors
            with a 90% target, checked on later dates. Coverage below 80% hides
            the range. No personal model is active.
          </p>
          {r.source === "synthetic" && (
            <>
              <p>
                Next-day ridge regression · research only. {r.matched} usable
                replay pairs. At least 140 are needed. Training uses this
                synthetic workspace only.
              </p>
              {r.matched >= 140 && (
                <button disabled={busy} onClick={() => run("train")}>
                  Evaluate synthetic model
                </button>
              )}
              {m && (
                <div className="fc-model">
                  <strong>
                    Research only ·{" "}
                    {m.status.replaceAll("_", " ").toLowerCase()}
                  </strong>
                  <p>
                    {m.trained.slice(0, 10)} · Version {m.id.slice(0, 12)} ·{" "}
                    {m.bytes} artifact bytes
                  </p>
                  {m.candidate && m.reference && (
                    <p>
                      Training labels {m.start} – {m.cutoff}. Final{" "}
                      {m.candidate.n} days · ridge MAE {m.candidate.mae} min
                      versus {m.baseline} MAE {m.reference.mae} min. Interval
                      coverage {pct(m.coverage!)}. Width {m.width} min.
                    </p>
                  )}
                  {m.status === "VALIDATION_FAILED" && (
                    <p>
                      The candidate did not pass all improvement, stability and
                      interval checks. The baseline stays in use.
                    </p>
                  )}
                  {m.status === "RESEARCH_ONLY" && (
                    <button
                      disabled={busy}
                      onClick={() => run(m.comparing ? "rollback" : "compare")}
                    >
                      {m.comparing
                        ? "Return to baseline only"
                        : "Compare research output"}
                    </button>
                  )}
                  {m.shadow !== null && (
                    <p>
                      Synthetic comparison only · {time(m.shadow)}. Saved
                      forecasts use the baseline.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </details>
    </div>
  );
}
export function ForecastPanel() {
  const [report, set] = useState<Forecast | null>(null),
    [error, fail] = useState(""),
    [busy, working] = useState<ForecastAction | null>("forecast");
  async function run(a: ForecastAction) {
    working(a);
    fail("");
    try {
      set(await read(a));
    } catch (e) {
      set(null);
      fail((e as Error).message);
    } finally {
      working(null);
    }
  }
  useEffect(() => {
    const c = new AbortController();
    read("forecast", c.signal)
      .then((v) => {
        if (!c.signal.aborted) set(v);
      })
      .catch((e) => {
        if (!c.signal.aborted) fail(e.message);
      })
      .finally(() => {
        if (!c.signal.aborted) working(null);
      });
    return () => c.abort();
  }, []);
  return (
    <section id="forecasts" className="os-panel fc">
      <div className="fc-head">
        <h2>
          <ChartSpline size={21} /> Study outlook
        </h2>
        <button disabled={!!busy} onClick={() => run("forecast")}>
          <RefreshCw size={14} /> Refresh outlook
        </button>
      </div>
      {busy && (
        <p className="fc-busy" role="status">
          {busy === "train"
            ? "Evaluating chronological folds…"
            : "Checking forecasts…"}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {report && <Results report={report} run={run} busy={!!busy} />}
    </section>
  );
}
