"use client";
import { useState, useEffect } from "react";
import { shift } from "@/lib/behavior";
import {
  categories,
  period,
  type Day,
  type Event,
  type page,
  type compare,
} from "@/lib/lifeContract";
import { Hero, useLife, DateBar, Comparison, now, fields } from "./Common";
function Events({
  items,
  remove,
  replay,
}: {
  items: Event[];
  remove?: (x: Event) => void;
  replay?: (d: string) => void;
}) {
  return (
    <div className="li-stream">
      {items.map((x) => (
        <details className="li-event" key={x.id} data-kind={x.category}>
          <summary>
            <small>
              {x.category} · {x.date} ·{" "}
              {x.at ? x.at.slice(11, 19) + " UTC" : "Date only"} · {x.status}
            </small>
            <strong>
              {x.description}
              {x.duration !== null ? " · " + x.duration + " min" : ""}
            </strong>
          </summary>
          <p>
            {x.date} · {x.source} · Source version {x.version}
          </p>
          <p>Evidence · {x.evidence.join(" · ")}</p>
          {x.created && (
            <p>
              Record created {x.created}. Creation time can differ from activity
              time.
            </p>
          )}
          {!!x.links.length && <p>Graph references · {x.links.join(" · ")}</p>}
          <div className="li-line">
            {replay && (
              <button onClick={() => replay(x.date)}>Replay date</button>
            )}
            {remove && x.category === "Milestone" && (
              <button onClick={() => remove(x)}>Delete milestone</button>
            )}
          </div>
        </details>
      ))}
    </div>
  );
}
function Stream({
  date,
  replay,
}: {
  date: string;
  replay: (s: string) => void;
}) {
  const [q, set] = useState<Record<string, string>>({
    view: "timeline",
    direction: "recent",
    start: shift(date, -29),
    end: date,
    page: "1",
    group: "day",
  });
  const { data, feedback, save, busy } = useLife<
    ReturnType<typeof page> & {
      filters: { id: string; kind: string; label: string }[];
    }
  >(q);
  const group = (date: string) =>
    q.group === "day" ? date : period(date, q.group as "week" | "month").start;
  const options = data?.filters.map((x) => (
    <option key={x.id} value={x.id}>
      {x.kind} · {x.label}
    </option>
  ));
  return (
    <div className="li-grid">
      <aside className="li-stack">
        <form
          key={JSON.stringify(q)}
          className="li-card"
          onSubmit={(e) => {
            const v = fields(e);
            set({
              view: "timeline",
              ...Object.fromEntries(Object.entries(v).filter(([, x]) => !!x)),
              page: "1",
            });
          }}
        >
          <h3>Explore history</h3>
          <label>
            Order dates
            <select name="direction" defaultValue={q.direction}>
              <option value="recent">Newest dates first</option>
              <option value="oldest">Oldest dates first</option>
            </select>
          </label>
          <div className="li-pair">
            <label>
              From
              <input name="start" type="date" required defaultValue={q.start} />
            </label>
            <label>
              Through
              <input name="end" type="date" required defaultValue={q.end} />
            </label>
          </div>
          <label>
            Filter events
            <select name="category" defaultValue={q.category}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            Goal or project
            <select
              name="link"
              key={data ? "ready" : "loading"}
              defaultValue={q.link}
            >
              <option value="">All connections</option>
              {options}
            </select>
          </label>
          <label>
            Group by
            <select name="group" defaultValue={q.group}>
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
            </select>
          </label>
          <label>
            Search descriptions
            <input
              name="search"
              defaultValue={q.search}
              type="search"
              maxLength={80}
              placeholder="Try focus or study"
            />
          </label>
          <button className="li-primary">Apply filters</button>
        </form>
        <details className="li-card">
          <summary>+ Personal milestone</summary>
          <form
            onSubmit={async (e) => {
              const f = e.currentTarget,
                v = fields(e);
              if (
                await save(
                  { action: "milestone", ...v, link: v.link || undefined },
                  "Private milestone saved.",
                )
              ) {
                f.reset();
                set({
                  view: "timeline",
                  direction: "recent",
                  start: v.date,
                  end: v.date,
                  page: "1",
                  group: "day",
                });
              }
            }}
          >
            <label>
              Milestone date
              <input
                name="date"
                type="date"
                required
                defaultValue={date}
                max={now()}
              />
            </label>
            <label>
              Milestone title
              <input name="title" required maxLength={100} />
            </label>
            <label>
              Description
              <textarea name="description" required maxLength={600} />
            </label>
            <label>
              Link goal or project
              <select name="link">
                <option value="">None</option>
                {options}
              </select>
            </label>
            <button disabled={busy}>Save milestone</button>
          </form>
        </details>
      </aside>
      <section className="li-card">
        {feedback}
        {data && (
          <>
            <div className="li-line">
              <h3>{data.total} events</h3>
              <small>
                {data.source} · {q.start} – {q.end}
              </small>
            </div>
            <p>
              Date-only items are sorted by category and ID. Their displayed
              order does not establish sequence.
            </p>
            {!data.total && (
              <p>
                No matching records. Try a wider date range or add a personal
                milestone.
              </p>
            )}
            {[...new Set(data.events.map((e) => group(e.date)))].map((key) => {
              const g = data.groups[key];
              return (
                <section key={key}>
                  <h4>
                    {q.group === "day"
                      ? key
                      : q.group === "week"
                        ? "Week of " + key
                        : key.slice(0, 7)}
                  </h4>
                  <p>
                    {g.events} {g.events === 1 ? "event" : "events"} · {g.dates}{" "}
                    {g.dates === 1 ? "date" : "dates"} ·{" "}
                    {g.study === null
                      ? "No study total in filter"
                      : g.study + " study min · " + g.measured + " measured"}
                  </p>
                  <Events
                    items={data.events.filter((x) => group(x.date) === key)}
                    replay={replay}
                    remove={(x) => {
                      if (confirm("Delete this personal milestone?"))
                        void save(
                          {
                            action: "delete",
                            id: x.ref,
                            version: +x.version,
                            confirm: "DELETE",
                          },
                          "Milestone deleted.",
                        );
                    }}
                  />
                </section>
              );
            })}
            <div className="li-line">
              <button
                disabled={data.page <= 1}
                onClick={() => set({ ...q, page: String(data.page - 1) })}
              >
                Previous page
              </button>
              <span>Page {data.page}</span>
              <button
                disabled={data.page * 12 >= data.total}
                onClick={() => set({ ...q, page: String(data.page + 1) })}
              >
                Next page
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
function Replay({ date, set }: { date: string; set: (s: string) => void }) {
  const { data, feedback } = useLife<{
    events: Event[];
    row: Day;
    mode: string;
  }>({ view: "replay", date });
  const [i, step] = useState(0);
  const x = data?.row,
    timed = data?.events.filter((e) => e.at) ?? [],
    untimed = data?.events.filter((e) => !e.at) ?? [];
  const tasks = x?.blocks.filter((b) => b.kind !== "break") ?? [];
  return (
    <div className="li-stack">
      <DateBar {...{ date, set }} />
      {feedback}
      {x && (
        <div className="li-pair">
          <div className="li-stack">
            <section className="li-card">
              <h3>{data?.mode}</h3>
              <p>
                {date} · {data?.source}
              </p>
              {!!timed.length && (
                <>
                  <div className="li-line">
                    <button onClick={() => step(i - 1)} disabled={!i}>
                      Back
                    </button>
                    {i + 1} / {timed.length}
                    <button
                      disabled={i >= timed.length - 1}
                      onClick={() => step(i + 1)}
                    >
                      Next event
                    </button>
                  </div>
                  <Events items={timed.slice(i, i + 1)} />
                </>
              )}
              <h4>Without reliable times</h4>
              {untimed.length ? (
                <Events items={untimed} />
              ) : (
                <p>No date-only records for this day.</p>
              )}
              <p>
                Only recorded instants can be stepped through. Date-only totals
                have no playback sequence.
              </p>
            </section>
          </div>
          <div className="li-stack">
            <section className="li-card">
              <h3>Plan and observations</h3>
              <p>
                {x.original
                  ? "Original targets captured on plan creation."
                  : "Original unavailable."}{" "}
                {x.planned
                  ? "Latest available plan shown."
                  : "No current plan."}
              </p>
              {(["study", "exercise", "sleep", "distance"] as const).map(
                (k) => {
                  const target = x.planned?.[k],
                    actual = x[k];
                  return (
                    <div className="li-entry" key={k}>
                      <b>
                        {k === "distance" ? "Running · km" : k + " · minutes"}
                      </b>
                      <p>
                        Original {x.original?.[k] ?? "—"} · Latest{" "}
                        {target ?? "—"} · Recorded {actual ?? "—"}
                      </p>
                      <small>
                        Recorded − latest ·{" "}
                        {target != null && actual != null
                          ? Number((actual - target).toFixed(2))
                          : "unavailable"}
                      </small>
                    </div>
                  );
                },
              )}
              <p>
                Focus · {x.focus ?? "—"} min from completed timers. Linked
                learning and focus minutes are never added to the routine total.
              </p>
              <p>
                {x.habits
                  ? x.done +
                    " / " +
                    x.habits +
                    " done or missed habit checks completed"
                  : "No done or missed habit checks"}{" "}
                ·{" "}
                {x.goals
                  ? x.goalMet + " / " + x.goals + " measured goals reached"
                  : "No matched daily goals"}
              </p>
              <p>— means no measurement. A recorded zero stays visible.</p>
            </section>
            <section className="li-card">
              <h3>Latest tasks</h3>
              <p>
                {tasks.length
                  ? tasks.filter((b) => b.done).length +
                    " / " +
                    tasks.length +
                    " non-break blocks checked"
                  : "No recorded tasks"}
              </p>
              {tasks.map((t, i) => (
                <div className="li-entry" key={i}>
                  {t.label} · {t.minutes} min ·{" "}
                  {t.done ? "Checked" : "Unchecked"}
                </div>
              ))}
              <p>
                Deferred by applied proposals ·{" "}
                {x.deferred.join(", ") || "None recorded"}
              </p>
              {x.limit.map((s) => (
                <p key={s}>{s}</p>
              ))}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
function Compare({ date }: { date: string }) {
  const [q, set] = useState({
    view: "compare",
    start: shift(date, -1),
    end: shift(date, -1),
    from: date,
    to: date,
  });
  const { data, feedback } = useLife<ReturnType<typeof compare>>(q);
  return (
    <div className="li-stack">
      <form
        className="li-card"
        onSubmit={(e) => {
          const { a, b, first, last, mode } = fields(e);
          const span = mode as "week" | "month",
            x = period(a, span),
            y = period(b, span);
          set({
            view: "compare",
            start: mode === "custom" || mode === "day" ? a : x.start,
            end: mode === "custom" ? first : mode === "day" ? a : x.end,
            from: mode === "custom" || mode === "day" ? b : y.start,
            to: mode === "custom" ? last : mode === "day" ? b : y.end,
          });
        }}
      >
        <label>
          Period type
          <select name="mode">
            <option value="day">Days</option>
            <option value="week">Weeks containing dates</option>
            <option value="month">Months containing dates</option>
            <option value="custom">Custom ranges</option>
          </select>
        </label>
        <div className="li-pair">
          {["a", "b"].map((k, i) => (
            <div className="li-stack" key={k}>
              <label>
                Period {k.toUpperCase()}
                <input
                  required
                  type="date"
                  name={k}
                  defaultValue={i ? date : shift(date, -1)}
                />
              </label>
              <label>
                Custom end {k.toUpperCase()}
                <input
                  type="date"
                  name={i ? "last" : "first"}
                  defaultValue={i ? date : shift(date, -1)}
                />
              </label>
            </div>
          ))}
        </div>
        <button>Compare periods</button>
      </form>
      {feedback}
      {data && <Comparison value={data} />}
    </div>
  );
}
export default function Timeline({ selected }: { selected: string }) {
  const [tab, show] = useState(""),
    [date, set] = useState(selected);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    Promise.resolve().then(() => {
      if (q.get("life")) {
        show(q.get("life") === "replay" ? "Replay" : "Events");
        const d = q.get("date");
        if (d && /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)))
          set(d);
      }
    });
  }, []);
  return (
    <section className="life" aria-label="Life Timeline">
      <div className="li-line">
        {["Events", "Replay", "Compare"].map((x) => (
          <button
            key={x}
            aria-pressed={tab === x}
            onClick={() => {
              set(selected);
              show(tab === x ? "" : x);
            }}
          >
            {x === "Events"
              ? "Life Timeline"
              : x === "Replay"
                ? "Routine Replay"
                : "Compare dates"}
          </button>
        ))}
      </div>
      {tab && (
        <>
          <Hero
            title={
              tab === "Replay"
                ? "Routine Replay"
                : tab === "Events"
                  ? "Life Timeline"
                  : "Compare periods"
            }
            note="Inspect your recorded evidence and the dates it covers."
          />
          {tab === "Events" ? (
            <Stream
              date={date}
              replay={(d) => {
                set(d);
                show("Replay");
              }}
            />
          ) : tab === "Replay" ? (
            <Replay key={date} {...{ date, set }} />
          ) : (
            <Compare date={date} />
          )}
        </>
      )}
    </section>
  );
}
