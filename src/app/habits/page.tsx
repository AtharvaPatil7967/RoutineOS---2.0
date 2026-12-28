"use client";
import { useState, useEffect } from "react";
import { getLocalDateString } from "@/lib/dateUtils";
import { DayNav, useDay } from "@/components/ui/Day";
import { moveDay, checkSummary } from "@/lib/dayView";
import type { Habit, HabitCheck } from "@prisma/client";
import { applyCheck } from "@/lib/habitView";
const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export default function Habits() {
  const [date, setDate] = useDay(),
    [items, setItems] = useState<(Habit & { checks: HabitCheck[] })[]>([]),
    [name, setName] = useState(""),
    [weekdays, setDays] = useState([1, 2, 3, 4, 5]),
    [minutes, setMinutes] = useState(""),
    [id, setId] = useState(""),
    [start, setStart] = useState(getLocalDateString),
    [error, setError] = useState("");
  const [loaded, setLoaded] = useState("");
  const [notice, announce] = useState("");
  const [pending, lock] = useState(false);
  const [preview, setPreview] = useState<HabitCheck | null>(null);
  const monthStart = date.slice(0, 8) + "01";
  const dates = Array.from({ length: 7 }, (_, i) => moveDay(date, i - 6));
  const from = monthStart < dates[0] ? monthStart : dates[0];
  const [counter, reload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/habits?start=" + from + "&end=" + date, {
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const result = await r.json();
        if (!controller.signal.aborted) {
          setItems(result);
          setLoaded(date);
          setError("");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not load habits.");
      });
    return () => controller.abort();
  }, [date, from, counter]);
  async function write(method: string, data: object, check?: HabitCheck) {
    if (pending) return false;
    if (check) setPreview(check);
    setError("");
    announce("");
    lock(true);
    try {
      const r = await fetch("/api/habits", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!r.ok) {
        setError("Check the habit name, schedule and duration.");
        return false;
      }
      if (check) setItems((rows) => applyCheck(rows, check));
      else reload((c) => c + 1);
      announce("Habit saved.");
      return true;
    } catch {
      setError("Could not save. Try again.");
      return false;
    } finally {
      setPreview(null);
      lock(false);
    }
  }
  return (
    <div className="page work habit-view">
      <header>
        <span className="eyebrow">Weekly practice</span>
        <h1>Recurring habits</h1>
      </header>
      <DayNav
        date={date}
        change={(d) => {
          setDate(d);
          announce("");
        }}
        label="Schedule for"
      />
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p role="alert">
          {error}{" "}
          <button className="button" onClick={() => reload((c) => c + 1)}>
            Retry
          </button>
        </p>
      )}
      <div className="habit-grid">
        <section className={id ? "panel stack editing" : "panel stack"}>
          <h2>{id ? "Edit habit" : "Create a habit"}</h2>
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const fields = {
                name,
                weekdays,
                minutes: minutes ? Number(minutes) : null,
                startDate: start,
              };
              if (
                await write(
                  id ? "PATCH" : "POST",
                  id ? { id, action: "edit", fields } : fields,
                )
              ) {
                setName("");
                setId("");
              }
            }}
          >
            <div className="grid-two">
              <label>
                Habit name
                <input
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                Minutes (optional)
                <input
                  type="number"
                  min="1"
                  max="1440"
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                />
              </label>
            </div>
            <label>
              Start date
              <input
                type="date"
                required
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <div className="tabs">
              {labels.map((l, i) => (
                <button
                  type="button"
                  key={l}
                  aria-pressed={weekdays.includes(i)}
                  onClick={() =>
                    setDays(
                      weekdays.includes(i)
                        ? weekdays.filter((d) => d !== i)
                        : [...weekdays, i],
                    )
                  }
                >
                  {l}
                </button>
              ))}
            </div>
            <button className="cta" disabled={pending || !weekdays.length}>
              {id ? "Save changes" : "Create habit"}
            </button>
            {id && (
              <button
                type="button"
                className="button"
                onClick={() => {
                  setId("");
                  setName("");
                  setDays([1, 2, 3, 4, 5]);
                  setStart(getLocalDateString());
                  setMinutes("");
                }}
              >
                Cancel edit
              </button>
            )}
          </form>
        </section>
        <section className="panel stack">
          <h2>Habit check-in</h2>
          <p>
            {date} · Last seven days and month to date. Only explicit checks
            count.
          </p>
          {loaded !== date && !error && <p role="status">Loading habits…</p>}
          {loaded === date && !items.length && (
            <p>Your recurring habits will appear here.</p>
          )}
          {loaded === date &&
            (preview ? applyCheck(items, preview) : items).map((h) => {
              const week = checkSummary(h.checks, dates[0], date),
                month = checkSummary(h.checks, monthStart, date);
              const due =
                !h.paused &&
                date >= h.startDate &&
                h.weekdays.includes(new Date(date + "T12:00Z").getUTCDay());
              return (
                <article key={h.id} className="notice stack">
                  <div>
                    <b>{h.name}</b> ·{" "}
                    {h.paused
                      ? "Paused"
                      : h.weekdays.map((i) => labels[i]).join(", ")}{" "}
                    {h.minutes ? " · " + h.minutes + " min" : ""}
                  </div>
                  <div className="check-strip">
                    {dates.map((d) => {
                      const state = h.checks.find((c) => c.date === d)?.state;
                      const desc = d + " · " + (state ?? "No check");
                      return (
                        <button
                          key={d}
                          title={desc}
                          aria-label={desc}
                          data-state={state}
                          aria-pressed={date === d}
                          onClick={() => setDate(d)}
                        >
                          {d.slice(-2)}
                          <strong key={state}>
                            {state === "done"
                              ? "✓"
                              : state === "missed"
                                ? "×"
                                : "–"}
                          </strong>
                        </button>
                      );
                    })}
                  </div>
                  <small>
                    Done / checked · 7 days{" "}
                    {week.observed ? week.done + "/" + week.observed : "—"} ·
                    Month{" "}
                    {month.observed ? month.done + "/" + month.observed : "—"} ·
                    ✓ Done · × Missed · – No check
                  </small>
                  <div className="actions">
                    {due && (
                      <select
                        aria-label={h.name + " completion"}
                        disabled={pending}
                        value={
                          h.checks.find((c) => c.date === date)?.state ??
                          "unlogged"
                        }
                        onChange={(e) => {
                          const state = e.target.value;
                          void write(
                            "PATCH",
                            { action: "check", id: h.id, date, state },
                            { habitId: h.id, date, state },
                          );
                        }}
                      >
                        <option value="unlogged">Scheduled · unlogged</option>
                        <option value="done">Completed</option>
                        <option value="missed">Missed</option>
                      </select>
                    )}
                    <button
                      onClick={() =>
                        write("PATCH", {
                          action: "pause",
                          id: h.id,
                          paused: !h.paused,
                        })
                      }
                    >
                      {h.paused ? "Resume" : "Pause"}
                    </button>
                    <button
                      onClick={() => {
                        setName(h.name);
                        setStart(h.startDate);
                        setDays(h.weekdays);
                        setMinutes(h.minutes?.toString() ?? "");
                        setId(h.id);
                        requestAnimationFrame(() =>
                          document
                            .querySelector<HTMLInputElement>(
                              ".habit-grid form input",
                            )
                            ?.focus(),
                        );
                      }}
                    >
                      Edit
                    </button>
                  </div>
                </article>
              );
            })}
        </section>
      </div>
    </div>
  );
}
