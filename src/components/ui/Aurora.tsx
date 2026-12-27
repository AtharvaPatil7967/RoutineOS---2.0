"use client";
import Image from "next/image";
import Link from "next/link";
import { useId, useState, useEffect, type ReactNode } from "react";
import { ArrowUpRight, ListChecks } from "lucide-react";
import type { Habit, HabitCheck } from "@prisma/client";
import { moveDay } from "@/lib/dayView";
import { formatDisplayDate } from "@/lib/dateUtils";
import { Panel, SectionHeader, Feedback } from "./Workspace";

export function Orbit({
  value,
  children,
}: {
  value: number;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="au-orbit">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="var(--os-primary)" />
            <stop offset=".45" stopColor="var(--au-blue)" />
            <stop offset=".8" stopColor="var(--os-intel)" />
            <stop offset="1" stopColor="var(--au-pink)" />
          </linearGradient>
        </defs>
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke="var(--os-border)"
          strokeWidth="8"
        />
        <circle
          className="au-arc"
          cx="60"
          cy="60"
          r="52"
          fill="none"
          stroke={"url(#" + id + ")"}
          strokeWidth="8"
          strokeLinecap={value > 0 ? "round" : "butt"}
          strokeOpacity={value > 0 ? 1 : 0}
          transform="rotate(-90 60 60)"
          pathLength="100"
          strokeDasharray="100"
          strokeDashoffset={100 - Math.max(0, Math.min(100, value))}
        />
      </svg>
      {children}
    </div>
  );
}

export function HabitMap({ today }: { today: string }) {
  const [rows, setRows] = useState<(Habit & { checks: HabitCheck[] })[] | null>(
    null,
  );
  const [error, fail] = useState(false);
  const dates = Array.from({ length: 7 }, (_, i) => moveDay(today, i - 6));
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/habits?start=" + moveDay(today, -6) + "&end=" + today, {
      signal: abort.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const items = await r.json();
        if (!abort.signal.aborted) setRows(items);
      })
      .catch(() => {
        if (!abort.signal.aborted) fail(true);
      });
    return () => abort.abort();
  }, [today]);
  return (
    <Panel className="au-habits">
      <SectionHeader title="Habit check-ins" icon={ListChecks}>
        <Link className="os-text-link" href="/habits">
          All habits <ArrowUpRight size={15} />
        </Link>
      </SectionHeader>
      {error ? (
        <Feedback kind="error">Habits unavailable.</Feedback>
      ) : !rows ? (
        <Feedback kind="loading">Loading habits…</Feedback>
      ) : rows.length ? (
        <>
          <table>
            <caption>Last seven days</caption>
            <thead>
              <tr>
                <th scope="col">Habit</th>
                {dates.map((d) => (
                  <th scope="col" key={d}>
                    <abbr title={d}>
                      {formatDisplayDate(d, { weekday: "narrow" })}
                    </abbr>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 5).map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    {row.name}
                    {!row.paused ? "" : " (paused)"}
                  </th>
                  {dates.map((date) => {
                    const state = row.checks.find(
                      (c) => c.date === date,
                    )?.state;
                    const label =
                      row.name + " · " + date + " · " + (state || "No check");
                    return (
                      <td key={date}>
                        <Link
                          href={"/habits?date=" + date}
                          title={label}
                          aria-label={label}
                        >
                          <span className="au-dot" data-state={state}>
                            {state === "done"
                              ? "✓"
                              : state === "missed"
                                ? "×"
                                : "–"}
                          </span>
                        </Link>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <small>✓ Done　 × Missed　 – No check</small>
        </>
      ) : (
        <p>Add a habit to see the last seven days of check-ins.</p>
      )}
    </Panel>
  );
}
export function LabSummary({ compact = false }: { compact?: boolean }) {
  type Trial = {
    state: string;
    title: string;
    assigned: string | null;
    pending: boolean;
    recorded: number;
    total: number;
    finding: string | null;
  };
  const [items, set] = useState<Trial[]>([]);
  useEffect(() => {
    let active = true;
    fetch("/api/intelligence/experiments?view=index")
      .then((r) => r.json())
      .then((d) => {
        if (active && d.index) set(d.index);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const current =
      items.find((x) => x.assigned) ?? items.find((x) => x.state === "active"),
    latest = items.find((x) => x.finding);
  if (compact && !current) return null;
  return (
    <Panel>
      <SectionHeader title="Experiment Lab">
        <Link href="/experiments" aria-label="Open Experiment Lab">
          <ArrowUpRight size={20} />
        </Link>
      </SectionHeader>
      <Link href="/experiments">
        <ul className="au-future">
          <li>
            <Image
              unoptimized
              src="/aurora/experiment.webp"
              alt=""
              width={66}
              height={66}
            />
            <div>
              <b>{current?.title ?? latest?.title ?? "Compare two routines"}</b>
              <p>
                {current
                  ? (current.assigned ?? "Rest day") +
                    " · " +
                    current.recorded +
                    "/" +
                    current.total +
                    (current.pending ? " · Log today" : "")
                  : latest
                    ? "Latest · " +
                      latest.finding?.replaceAll("_", " ").toLowerCase()
                    : "Design a personal experiment"}
              </p>
            </div>
          </li>
        </ul>
      </Link>
    </Panel>
  );
}
