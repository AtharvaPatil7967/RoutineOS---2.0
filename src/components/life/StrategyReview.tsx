"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { Review } from "@/lib/lifeReview";
import { Hero, useLife, Comparison, now } from "./Common";

function Findings({ r }: { r: Review }) {
  const a = r.comparison.second;
  return (
    <div className="li-stack">
      <div className="li-line">
        <h3>
          {a.start} – {a.end}
        </h3>
        <small>
          Version {r.version} · {r.span}
        </small>
      </div>
      <div className="li-metrics">
        {[
          [a.logged, a.days, "Dates logged"],
          [a.checked, a.tasks, "Non-break tasks checked"],
          [a.done, a.habits, "Habits done · done or missed"],
        ].map(([v, n, label]) => (
          <div className="li-card" key={label}>
            <small>{label}</small>
            <strong>{n ? v + " / " + n : "No checks"}</strong>
            {!!n && <progress value={+v} max={+n} />}
          </div>
        ))}
      </div>
      <div className="li-pair">
        <div className="li-stack">
          <section className="li-card">
            <h3>What the records show</h3>
            {r.goals.map((g) => (
              <details className="li-entry" key={g.id}>
                <summary>
                  {g.metric} · {g.amount ?? "—"} / {g.target}{" "}
                  {g.metric === "distance" ? "km" : "min"}
                </summary>
                <p>
                  {g.days} measured dates ·{" "}
                  {g.reached
                    ? "Reached in recorded data"
                    : "No confirmed attainment"}{" "}
                  · Goal {g.id}
                </p>
              </details>
            ))}
            {r.findings.map((x) => (
              <div className="li-entry" key={x.label}>
                <b>{x.label}</b>
                <p>{x.value}</p>
              </div>
            ))}
            <p>
              Current learning context · {r.context.demonstrated} objectives
              meeting their rules today.
            </p>
          </section>
          <Comparison value={r.comparison} />
        </div>
        <aside className="li-stack">
          <section className="li-card">
            <h3>Next actions</h3>
            {r.actions.map((x) => (
              <article className="li-entry" key={x.href}>
                <b>{x.reason}</b>
                <p>{x.evidence}</p>
                <p>{x.limit}</p>
                <Link href={x.href}>{x.action} →</Link>
              </article>
            ))}
            <p>You decide what changes. Plan approval stays in Planner.</p>
          </section>
          <section className="li-card">
            <h3>Strategy follow-up</h3>
            {!r.strategies.length && (
              <p>No applied proposals in this window.</p>
            )}
            {r.strategies.map((x) => (
              <div className="li-entry" key={x.id}>
                <b>{x.day} · applied</b>
                <p>
                  {x.before} of 7 prior and {x.after} of 7 subsequent days
                  measured around application.
                </p>
                <p>
                  {x.change === null
                    ? "Insufficient comparable observations."
                    : x.change + " min change across seven-day study totals."}
                </p>
              </div>
            ))}
            <p>
              Application does not establish adherence. Workload, interruptions
              and other changes can affect observations. Only evaluated
              experiments can support a difference under tested conditions.
            </p>
            <h4>Current Digital Twin · {r.state}</h4>
            <p>
              {r.twin
                ? r.twin.statement +
                  " · " +
                  r.twin.start +
                  " – " +
                  r.twin.end +
                  " · " +
                  r.twin.limitation
                : "No supported current pattern to include."}
            </p>
            <h4>Forecast versus recorded study</h4>
            {r.predictions.length ? (
              r.predictions.map((x) => (
                <details key={x.date + x.issued}>
                  <summary>
                    {x.date} · {Math.round(x.estimate)} predicted / {x.actual}{" "}
                    recorded min
                  </summary>
                  <p>
                    Issued {x.issued} · {x.method}
                  </p>
                </details>
              ))
            ) : (
              <p>
                {r.forecastAvailable
                  ? "No matched one-day forecasts in available history."
                  : "Forecast service unavailable."}
              </p>
            )}
          </section>
          <details className="li-card">
            <summary>
              Evidence · {r.refs.length} references across both periods
            </summary>
            <div className="li-list">
              {r.refs.map((x) => (
                <div key={x.id}>
                  <Link href={"/calendar?life=replay&date=" + x.date}>
                    {x.category} · {x.date}
                  </Link>
                  <p>
                    {x.id} · v{x.version}
                  </p>
                </div>
              ))}
            </div>
          </details>
        </aside>
      </div>
    </div>
  );
}
type Snapshot = {
  id: string;
  date: string;
  state: string;
  version: number;
  createdAt: string;
};
function Archive({
  selected,
  set,
}: {
  selected: string;
  set: (s: string) => void;
}) {
  const { data, feedback, save } = useLife<{
    items?: Snapshot[];
    stale?: boolean;
    report?: Review;
    generated?: string;
  }>({ view: "archive", ...(selected ? { id: selected } : {}) });
  return (
    <div className="li-stack">
      {feedback}
      {selected ? (
        <>
          <button onClick={() => set("")}>Back to saved reviews</button>
          <p>{data?.generated}</p>
          {data?.stale && (
            <p role="alert">
              This snapshot is stale. Sources or permissions changed, or
              evidence is unavailable. Generate a fresh review.
            </p>
          )}
          {data?.report && <Findings r={data.report} />}
        </>
      ) : (
        <section className="li-card">
          <h3>Saved reviews</h3>
          {data && !data.items?.length && (
            <p>
              Save a generated review to compare it with future observations.
            </p>
          )}
          {data?.items?.map((x) => (
            <div key={x.id} className="li-line">
              <button onClick={() => set(x.id)}>
                {x.state} · {x.date} · saved {x.createdAt.slice(0, 16)}
              </button>
              <button
                onClick={() => {
                  if (confirm("Delete this saved report?"))
                    void save(
                      {
                        action: "delete",
                        id: x.id,
                        version: x.version,
                        confirm: "DELETE",
                      },
                      "Snapshot deleted.",
                    );
                }}
              >
                Delete snapshot
              </button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
function Live({ date, span }: { date: string; span: string }) {
  const { data, save, feedback, busy } = useLife<{
    report: Review;
    generated: string;
  }>({ view: "review", span, date });
  return (
    <div className="li-stack">
      {feedback}
      {data && (
        <>
          <div className="li-line">
            <button
              className="li-primary"
              disabled={busy}
              onClick={() =>
                save(
                  {
                    action: "save",
                    date,
                    span,
                    revision: data.report.revision,
                  },
                  "Snapshot saved. Open Saved reviews to check freshness.",
                )
              }
            >
              Save snapshot
            </button>
            <small>
              {data.source} · Generated {data.generated.slice(0, 16)} UTC
            </small>
          </div>
          <Findings r={data.report} />
        </>
      )}
    </div>
  );
}
export function StrategyReview({
  span,
  anchor,
}: {
  span: "week" | "month";
  anchor: string;
}) {
  const [open, toggle] = useState(false),
    [archive, show] = useState(false),
    [selected, pick] = useState("");
  useEffect(() => {
    if (new URLSearchParams(location.search).get("life") === "review")
      Promise.resolve().then(() => toggle(true));
  }, []);
  const date = anchor > now() ? now() : anchor;
  return (
    <section className="life" aria-label="Strategy review">
      <div className="li-line">
        <button
          aria-expanded={open}
          onClick={() => {
            toggle(!open);
            show(false);
          }}
        >
          {open ? "Close strategy review" : "Strategy review"}
        </button>
      </div>
      {open && (
        <>
          <Hero
            title={
              span === "week"
                ? "Weekly strategy review"
                : "Monthly strategy review"
            }
            note="Review this period against the preceding one. Change the period above."
          >
            <div className="li-line">
              <button aria-pressed={!archive} onClick={() => show(false)}>
                Findings
              </button>
              <button
                aria-pressed={archive}
                onClick={() => {
                  pick("");
                  show(true);
                }}
              >
                Saved reviews
              </button>
              <Link
                href={
                  (span === "week" ? "/monthly-review" : "/weekly-analysis") +
                  "?life=review"
                }
              >
                {span === "week" ? "Monthly" : "Weekly"} →
              </Link>
            </div>
          </Hero>
          {archive ? (
            <Archive selected={selected} set={pick} />
          ) : anchor > now() ? (
            <p>Choose a current or past period.</p>
          ) : (
            <Live key={date} date={date} span={span} />
          )}
        </>
      )}
    </section>
  );
}
