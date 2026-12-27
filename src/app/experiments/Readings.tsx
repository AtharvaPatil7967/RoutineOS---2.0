import { useState } from "react";
import { ChartNoAxesColumn, FileSearch } from "lucide-react";
import { Panel, SectionHeader } from "@/components/ui/Workspace";
import {
  metrics,
  unit,
  manual,
  type LabItem,
  type Reading,
  type Entry,
} from "@/lib/labContract";
import { Method } from "./Wizard";

const fmt = (n: number | null, u = "") =>
  n === null ? "—" : Number(n.toFixed(4)) + " " + u;
const short = (day: string) =>
  new Date(day + "T00:00:00Z").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
export type Send = (action: string, extra?: Record<string, unknown>) => void;
export function Findings({ item, send }: { item: LabItem; send: Send }) {
  const { protocol: p, report: r, rows } = item;
  const [focus, select] = useState(0);
  if (!r) return null;
  const u = unit(p.primary),
    effectUnit = u === "%" ? "pp" : u;
  const max = Math.max(1, ...rows.map((d) => d.value ?? 0)),
    point = rows[focus];
  const label = (d: Reading) =>
    short(d.day) +
    " · " +
    d.assigned +
    " · " +
    (d.value === null ? "Missing" : fmt(d.value, u));
  return (
    <Panel className="lab-results">
      <SectionHeader
        icon={ChartNoAxesColumn}
        title={p.quiz ? "Correct answers" : metrics[p.primary][0]}
      >
        <span className="lab-tag">
          {r.status.toLowerCase().replaceAll("_", " ")}
        </span>
      </SectionHeader>
      <div className="lab-row">
        <strong className="lab-delta">
          {r.effect !== null && r.effect > 0 ? "+" : ""}
          {fmt(r.effect, effectUnit)}
        </strong>
        <p>
          A minus B · daily average
          <br />
          Meaningful from {p.threshold} {effectUnit}
        </p>
      </div>
      <div className="lab-grid">
        {[r.a, r.b].map((g, i) => (
          <section className="lab-group" key={i} data-arm={i ? "B" : "A"}>
            <b>{i ? "B · " + p.b : "A · " + p.a}</b>
            <h3>{fmt(g.mean, u)}</h3>
            <div className="lab-track">
              <i style={{ width: (100 * (g.mean ?? 0)) / max + "%" }} />
            </div>
            <p>
              {g.n} of {g.assigned} observed · {g.missing} missing
              <br />
              Median {fmt(g.median, u)}
              <br />
              Adherence {g.adhered}/{g.assigned} (
              {Math.round((100 * g.adhered) / g.assigned)}%) ·{" "}
              {g.assigned - g.known} unknown
            </p>
            <small>
              Exploratory mean on adherent days {fmt(g.exploratory, u)}
              {p.secondary && (
                <>
                  <br />
                  {metrics[p.secondary][0]} ·{" "}
                  {fmt(g.secondary, unit(p.secondary))} (n = {g.secondaryN})
                </>
              )}
            </small>
          </section>
        ))}
      </div>
      <div className="lab-row lab-apart">
        <h3>Daily outcomes</h3>
        <output>{label(point)}</output>
      </div>
      <div
        className="lab-chart"
        role="group"
        aria-label="Assigned daily outcomes from zero"
      >
        {rows.map((d, i) => (
          <button
            key={d.day}
            data-arm={d.assigned}
            title={label(d)}
            aria-label={label(d)}
            aria-pressed={focus === i}
            onFocus={() => select(i)}
            onMouseEnter={() => select(i)}
            onClick={() => select(i)}
          >
            {d.value === null ? (
              "×"
            ) : (
              <i style={{ height: (100 * d.value) / max + "%" }} />
            )}
          </button>
        ))}
      </div>
      <div className="lab-row lab-apart">
        <small>{short(p.start)}</small>
        <small>
          By assignment · × missing · 0 to {max} {u}
        </small>
        <small>{short(rows.at(-1)!.day)}</small>
      </div>
      <div className="lab-box">
        <b>
          {r.test
            ? "Paired randomization · p = " +
              r.test.p +
              " · " +
              r.test.draws +
              " " +
              r.test.method +
              " assignments"
            : "Descriptive comparison only"}
        </b>
        <p>
          {r.review
            ? "The randomized comparison supports a higher average for " +
              r.review +
              " under the tested conditions. "
            : "No strategy recommendation. "}
          {r.reasons.join(" ")}
        </p>
        <small>
          {item.source} · Protocol {item.revision} · {p.start} –{" "}
          {rows.at(-1)?.day} UTC · Evidence {r.digest.slice(0, 10)}
        </small>
      </div>
      <Method />
      {r.review ? (
        <>
          <p>
            Review a {p.minutes}-minute study block for “
            {r.review === "A" ? p.a : p.b}” tomorrow. Check timing and fit in My
            Day. Applying a plan requires separate approval.
          </p>
          <button
            className="lab-main"
            onClick={() => send("propose", { confirm: "PREVIEW" })}
          >
            Prepare planner proposal
          </button>
        </>
      ) : (
        <p>
          Keep your routine unchanged. Check incomplete records or repeat with a
          fresh protocol.
        </p>
      )}
    </Panel>
  );
}
function Editor({
  item,
  row,
  send,
}: {
  item: LabItem;
  row: Reading;
  send: Send;
}) {
  const p = item.protocol;
  const [e, edit] = useState<Entry>(
    row.entry
      ? {
          followed: row.entry.followed,
          amount: row.entry.amount,
          total: row.entry.total,
          missed: row.entry.missed,
          deviation: row.entry.deviation,
          note: row.entry.note,
        }
      : {
          followed: null,
          amount: null,
          total: null,
          missed: false,
          deviation: false,
          note: "",
        },
  );
  const num = (k: "amount" | "total", title: string) => (
    <label>
      {title}
      <input
        type="number"
        min={k === "total" ? 1 : 0}
        value={e[k] ?? ""}
        onChange={(ev) =>
          edit({ ...e, [k]: ev.target.value ? +ev.target.value : null })
        }
      />
    </label>
  );
  return (
    <div className="lab-box lab-stack">
      <b>
        {row.day} · {row.assigned} · {row.assigned === "A" ? p.a : p.b}
      </b>
      <p>
        {manual(p.primary)
          ? p.measure
          : metrics[p.primary][0] +
            " · " +
            fmt(row.value, unit(p.primary))}{" "}
        ·{" "}
        {p.quiz
          ? "First eligible submission per UTC day, scored against one fixed version. Missing results stay missing."
          : metrics[p.primary][1]}
      </p>
      <label className="lab-check">
        <input
          type="checkbox"
          checked={e.missed}
          onChange={(ev) =>
            edit({
              ...e,
              missed: ev.target.checked,
              followed: null,
              amount: null,
              total: null,
            })
          }
        />
        Missed this observation
      </label>
      {!e.missed && (
        <>
          <label>
            Strategy actually followed
            <select
              value={e.followed ?? ""}
              onChange={(ev) =>
                edit({
                  ...e,
                  followed: (ev.target.value as Entry["followed"]) || null,
                })
              }
            >
              <option value="">Select strategy</option>
              <option value="A">A · {p.a}</option>
              <option value="B">B · {p.b}</option>
              <option value="other">Other or neither</option>
            </select>
          </label>
          {manual(p.primary) && !p.quiz && (
            <div className="lab-grid">
              {num("amount", "Completed")}
              {p.primary === "fraction" && num("total", "Planned")}
            </div>
          )}
        </>
      )}
      <label className="lab-check">
        <input
          type="checkbox"
          checked={e.deviation}
          onChange={(ev) => edit({ ...e, deviation: ev.target.checked })}
        />
        Deviation, carryover or routine change
      </label>
      <label>
        Observation note
        <input
          value={e.note}
          maxLength={160}
          onChange={(ev) => edit({ ...e, note: ev.target.value })}
        />
      </label>
      {item.report && (
        <p>Changes clear this result until you evaluate again.</p>
      )}
      <div className="lab-row">
        <button
          className="lab-main"
          onClick={() =>
            send("record", { day: row.day, entry: e, replace: !!row.entry })
          }
        >
          {row.entry ? "Save correction" : "Record observation"}
        </button>
        {row.entry && (
          <button
            onClick={() => {
              if (
                confirm(
                  "Remove this observation and clear any result? Linked records will remain.",
                )
              )
                send("removeEntry", { day: row.day });
            }}
          >
            Remove entry
          </button>
        )}
      </div>
    </div>
  );
}
export function Calendar({
  item,
  today,
  send,
}: {
  item: LabItem;
  today: string;
  send: Send;
}) {
  const { rows, protocol: p } = item;
  const [day, pick] = useState(rows.find((x) => x.day === today)?.day ?? "");
  const row = rows.find((x) => x.day === day);
  return (
    <Panel>
      <SectionHeader title="Assignment calendar" />
      <div className="lab-row">
        <b data-arm="A">A · {p.a}</b>
        <b data-arm="B">B · {p.b}</b>
      </div>
      <div className="lab-calendar">
        {rows.map((d) => (
          <button
            key={d.day}
            aria-label={d.day + " " + d.assigned}
            data-arm={d.assigned}
            aria-pressed={d.day === day}
            onClick={() => pick(d.day)}
          >
            <small>{short(d.day)}</small>
            <b>
              {d.assigned}{" "}
              {d.paused ? "Ⅱ" : d.entry?.missed ? "×" : d.entry ? "✓" : ""}
            </b>
          </button>
        ))}
      </div>
      <p>
        UTC · ✓ logged · × missed · Ⅱ paused.{" "}
        {p.gap ? "Unlisted dates are washout days." : ""} Choose a date to
        inspect it.
      </p>
      {row &&
        (item.approvedAt &&
        row.day <= today &&
        !row.paused &&
        item.state !== "paused" &&
        item.state !== "cancelled" ? (
          <Editor key={item.version + day} item={item} row={row} send={send} />
        ) : (
          <b>
            {row.day} · {row.assigned === "A" ? p.a : p.b} · Entry closed
          </b>
        ))}
      {item.approvedAt && (
        <details>
          <summary>
            <FileSearch size={16} /> Evidence by date
          </summary>
          <p>
            {item.source} · UTC daily windows · Source fingerprints change after
            corrections. {item.report && "Calculated " + item.report.asOf}
          </p>
          {rows.map((x) => (
            <div className="lab-evidence" key={x.day}>
              <b>
                {x.day} · Assigned {x.assigned} · Followed{" "}
                {x.followed ?? "unknown"}
              </b>
              <p>
                {x.paused
                  ? "Paused"
                  : x.entry?.missed
                    ? "Missed"
                    : x.day > today
                      ? "Upcoming"
                      : x.value === null
                        ? "Missing"
                        : fmt(x.value, unit(p.primary))}{" "}
                {p.secondary &&
                  metrics[p.secondary][0] +
                    " " +
                    fmt(x.secondary, unit(p.secondary))}{" "}
                {x.deviation && " · Deviation"} {x.entry?.note}
              </p>
              <small>
                {x.refs.join(" · ")} {x.entry?.at}
              </small>
            </div>
          ))}
        </details>
      )}
    </Panel>
  );
}
