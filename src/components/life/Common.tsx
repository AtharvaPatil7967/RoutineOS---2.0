"use client";
import Link from "next/link";
import { useState, useEffect, type ReactNode, type FormEvent } from "react";
import { shift } from "@/lib/behavior";
import type { compare } from "@/lib/lifeContract";
import "./life.css";

export const now = () => new Date().toISOString().slice(0, 10);
export function fields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
}
export async function api(query: string, body?: unknown, signal?: AbortSignal) {
  const response = await fetch("/api/intelligence/life" + query, {
    signal,
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Could not load records.");
  return data;
}
export function useLife<T>(params: Record<string, string>) {
  const [result, set] = useState<{
      key: string;
      data: T & { today: string; source: string };
    }>(),
    [message, say] = useState(""),
    [busy, wait] = useState(false),
    [n, refresh] = useState(0);
  const key = "?" + new URLSearchParams(params);
  useEffect(() => {
    const ctrl = new AbortController();
    api(key, undefined, ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) set({ key, data });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) say(e.message);
      });
    return () => ctrl.abort();
  }, [key, n]);
  async function save(input: unknown, notice = "Saved") {
    if (busy) return;
    wait(true);
    say("");
    try {
      const r = await api("", input);
      say(notice);
      refresh((v) => v + 1);
      return r;
    } catch (e) {
      say(e instanceof Error ? e.message : "Refresh and try again.");
    } finally {
      wait(false);
    }
  }
  const data = result?.key === key ? result.data : undefined;
  const feedback = (
    <div role="status" className="li-message">
      {busy ? "Saving…" : message || (!data ? "Loading records…" : "")}
      {message && (
        <button
          onClick={() => {
            say("");
            refresh((v) => v + 1);
          }}
        >
          Refresh
        </button>
      )}
    </div>
  );
  return { data, feedback, save, busy };
}
export function Hero({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children?: ReactNode;
}) {
  return (
    <header className="li-hero">
      <div>
        <small>LIFE INTELLIGENCE · UTC</small>
        <h2>{title}</h2>
        <p>{note}</p>
        {children}
      </div>
      <svg aria-hidden="true" viewBox="0 0 260 115">
        <defs>
          <linearGradient id="li-light">
            <stop stopColor="#4ddcc9" />
            <stop offset=".5" stopColor="#7abfff" />
            <stop offset="1" stopColor="#bd91ff" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((i) => (
          <path
            key={i}
            d="M8 84 C50 90 58 14 102 45 S156 100 192 48 T253 34"
            fill="none"
            stroke="url(#li-light)"
            strokeWidth={i ? 1.4 : 3.5}
            opacity={1 - i * 0.22}
            transform={"translate(0 " + i * 7 + ")"}
          />
        ))}
        {[
          [29, 79],
          [102, 45],
          [158, 78],
          [213, 23],
        ].map(([x, y], i) => (
          <g key={i} fill={i === 2 ? "#ffc070" : "#66e8db"}>
            <circle cx={x} cy={y} r="16" opacity=".18" />
            <circle cx={x} cy={y} r="6" />
          </g>
        ))}
      </svg>
    </header>
  );
}
export function DateBar({
  date,
  set,
}: {
  date: string;
  set: (s: string) => void;
}) {
  return (
    <div className="li-line">
      <button
        aria-label="Previous recorded day"
        onClick={() => set(shift(date, -1))}
      >
        ←
      </button>
      <input
        type="date"
        aria-label="Selected date"
        value={date}
        onChange={(e) => {
          if (e.target.value) set(e.target.value);
        }}
      />
      <button
        aria-label="Next recorded day"
        onClick={() => set(shift(date, 1))}
      >
        →
      </button>
      <button onClick={() => set(now())}>Today</button>
    </div>
  );
}
export function Comparison({ value }: { value: ReturnType<typeof compare> }) {
  const { first: a, second: b, changes } = value;
  return (
    <section className="li-card">
      <h3>Period comparison</h3>
      <p>
        A · {a.start} – {a.end} · {a.logged}/{a.days} routine dates
      </p>
      <p>
        B · {b.start} – {b.end} · {b.logged}/{b.days} routine dates
      </p>
      {a.stats.map((x, i) => {
        const y = b.stats[i],
          max = Math.max(1, x.sum ?? 0, y.sum ?? 0);
        return (
          <div className="li-entry" key={x.k}>
            <div className="li-line">
              <b>{x.k === "distance" ? "Run · km" : x.k + " · min"}</b>
              <small>
                {changes[i] === null
                  ? "Daily change unavailable"
                  : "B − A · " + changes[i] + " per day"}
              </small>
            </div>
            {[x, y].map((v, j) => (
              <div className="li-bar" key={j}>
                <span>{j ? "B" : "A"}</span>
                <div>
                  <i style={{ width: (100 * (v.sum ?? 0)) / max + "%" }} />
                </div>
                <span>
                  {v.sum ?? "—"} · {v.n} dates
                </span>
              </div>
            ))}
          </div>
        );
      })}
      <p>
        Bars show recorded totals. Daily changes require complete,
        non-overlapping, finished periods with observations on every date. Focus
        is separate from study.
      </p>
    </section>
  );
}
export function LifeSummary() {
  const { data } = useLife<{ pending: number; yesterday: boolean }>({
    view: "summary",
  });
  return data ? (
    <div className="li-line os-kicker">
      {data.yesterday && (
        <Link href={"/calendar?life=replay&date=" + shift(data.today, -1)}>
          Replay yesterday
        </Link>
      )}
      <Link href="/weekly-analysis?life=review">Review this week</Link>
      {!!data.pending && (
        <Link href="/journal">{data.pending} decisions due</Link>
      )}
    </div>
  ) : null;
}
