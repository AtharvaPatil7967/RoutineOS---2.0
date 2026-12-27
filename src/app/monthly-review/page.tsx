"use client";
import { useEffect, useState } from "react";
import {StrategyReview} from "@/components/life/StrategyReview";
import Link from "next/link";
import type { Evidence } from "@/lib/coach/evidence";
import { getLocalDateString } from "@/lib/dateUtils";
import GoalProgress from "@/components/GoalProgress";
import PatternReport from "@/components/PatternReport";
export default function Monthly() {
  const [month, setMonth] = useState(() => getLocalDateString().slice(0, 7)),
    [e, setEvidence] = useState<Evidence | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    if (!/^\d{4}-\d{2}$/.test(month)) return;
    const [year, m] = month.split("-").map(Number),
      end = getLocalDateString(new Date(year, m, 0));
    const controller = new AbortController();
    fetch("/api/evidence?start=" + month + "-01&end=" + end, {
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((v) => {
        setEvidence(v);
        setError("");
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load this month.");
      });
    return () => controller.abort();
  }, [month]);
  const current = e?.period.start.startsWith(month) ? e : null;
  const rows = current
    ? [
        [
          "Study hours",
          current.summary.studyHours,
          current.previous.studyHours,
        ],
        [
          "Average sleep (h)",
          current.summary.meanSleep,
          current.previous.meanSleep,
        ],
        ["Running (km)", current.summary.runningKm, current.previous.runningKm],
        [
          "Workout (min)",
          current.summary.workoutMinutes,
          current.previous.workoutMinutes,
        ],
        ["Hobby days", current.summary.hobbyDays, current.previous.hobbyDays],
        [
          "Average score",
          current.summary.meanScore,
          current.previous.meanScore,
        ],
      ]
    : [];
  return (
    <div className="page work monthly">
      <header className="dashhead">
        <div>
          <span className="eyebrow">Reflection</span>
          <h1>Monthly review</h1>
        </div>
        <label>
          Report month
          <input
            type="month"
            value={month}
            onChange={(ev) => setMonth(ev.target.value)}
          />
        </label>
      </header>
      <StrategyReview span="month" anchor={month+"-01"}/>
      <div className="report-nav">
        <span>
          {current
            ? current.summary.loggedDays === 1
              ? "1 day logged"
              : current.summary.loggedDays + " days logged"
            : "Monthly totals"}
        </span>
        <Link href="/weekly-analysis">Open weekly review →</Link>
      </div>
      {error && <p role="alert">{error}</p>}
      {current ? (
        <>
          <section className="panel stack">
            <h2>Month over month</h2>
            <p>
              {current.period.start} through {current.period.end}. The
              comparison includes {current.summary.loggedDays} logged{" "}
              {current.summary.loggedDays === 1 ? "day" : "days"} this month and{" "}
              {current.previous.loggedDays} last month. Sleep averages use{" "}
              {current.summary.sleepDays} and {current.previous.sleepDays}{" "}
              recorded measurements, respectively.
            </p>
            {current.summary.loggedDays === 0 && (
              <p className="notice">
                No routine entries this month.{" "}
                <Link href="/daily-log">Open activity log →</Link>
              </p>
            )}
            <div
              className="report-table"
              role="region"
              aria-label="Monthly comparison"
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    <th>Activity</th>
                    <th>This month</th>
                    <th>Last month</th>
                    <th>Change</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([name, now, prior]) => (
                    <tr key={name}>
                      <td>{name}</td>
                      <td>{now ?? "—"}</td>
                      <td>{prior ?? "—"}</td>
                      <td>
                        {typeof now === "number" && typeof prior === "number"
                          ? new Intl.NumberFormat("en", {
                              signDisplay: "exceptZero",
                              maximumFractionDigits: 2,
                            }).format(now - prior)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel stack">
            <h2>Habit consistency</h2>
            {current.habitConsistency.ranked.map((h, i) => (
              <p key={i}>
                {h.name} · {h.done} done / {h.recorded} checked
              </p>
            ))}
            <p>
              Up to three habits with at least two checks. Unlogged dates are
              excluded.
            </p>
          </section>
          <PatternReport data={current} />
          <section className="panel stack">
            <h2>Next month</h2>
            <p>
              {current.habitConsistency.ranked[0]
                ? `${current.habitConsistency.ranked[0].name} was completed on ${current.habitConsistency.ranked[0].done} of ${current.habitConsistency.ranked[0].recorded} recorded checks. Keep its schedule if it still fits.`
                : "Record done or missed checks for one habit to build a useful comparison."}
            </p>
            <p>
              {current.summary.matchedPlans >= 3
                ? `Use the observed average of ${current.summary.meanCompleted} study hours on matched days when planning a similar day.`
                : "Record both the plan and the result on the same day to assess whether your study budget is realistic."}
            </p>
          </section>
          <GoalProgress
            goals={current.goals.filter((goal) => goal.period === "MONTHLY")}
            title="Monthly goals"
          />
        </>
      ) : (
        !error && (
          <div className="skeleton" aria-label="Loading monthly review" />
        )
      )}
    </div>
  );
}
