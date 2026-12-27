"use client";
import { useState } from "react";
import type { Habit, HabitCheck, FocusSession } from "@prisma/client";
import { checkSummary } from "@/lib/dayView";
import { Feedback } from "./Workspace";
export function ActivityReview({ start, end }: { start: string; end: string }) {
  const [summary, setSummary] = useState<{
    checks: number;
    done: number;
    minutes: number;
    count: number;
    limited: boolean;
  } | null>(null);
  const [error, fail] = useState(false);
  const [pending, setPending] = useState(false);
  async function read() {
    if (pending || summary) return;
    setPending(true);
    fail(false);
    try {
      const [habits, focus] = await Promise.all([
        fetch("/api/habits?start=" + start + "&end=" + end),
        fetch("/api/focus"),
      ]);
      if (!habits.ok || !focus.ok) throw Error();
      const rows: (Habit & { checks: HabitCheck[] })[] = await habits.json(),
        sessions: FocusSession[] = await focus.json();
      const { done, observed } = checkSummary(
        rows.flatMap((r) => r.checks),
        start,
        end,
      );
      const completed = sessions.filter(
        (s) =>
          s.date >= start &&
          s.date <= end &&
          s.mode === "focus" &&
          s.state === "complete",
      );
      setSummary({
        checks: observed,
        done,
        minutes: completed.reduce((sum, item) => sum + item.minutes, 0),
        count: completed.length,
        limited: sessions.length === 40,
      });
    } catch {
      fail(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <details
      className="panel"
      onToggle={(e) => {
        if (e.currentTarget.open) void read();
      }}
    >
      <summary>
        Habits and focus · {start} – {end}
      </summary>
      {error ? (
        <Feedback kind="error">
          Could not load activity.{" "}
          <button className="button" onClick={read}>
            Retry
          </button>
        </Feedback>
      ) : summary ? (
        <div className="grid-two">
          <section className="notice">
            <h3>Habit check-ins</h3>
            <p>
              {summary.checks
                ? summary.done +
                  " completed out of " +
                  summary.checks +
                  " recorded checks."
                : "No habit checks recorded."}
            </p>
            <small>Unlogged dates are excluded.</small>
          </section>
          <section className="notice">
            <h3>Completed focus</h3>
            <p>
              {summary.count
                ? summary.minutes +
                  " min across " +
                  summary.count +
                  " sessions."
                : "No completed sessions in the available records."}
            </p>
            <small>
              {summary.limited
                ? "Only the 40 most recent sessions are available."
                : "Breaks and cancelled sessions are excluded."}
            </small>
          </section>
        </div>
      ) : (
        <Feedback kind="loading">Checking activity…</Feedback>
      )}
    </details>
  );
}
