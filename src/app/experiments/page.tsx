"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Plus, RefreshCw, FlaskConical } from "lucide-react";
import { Workspace, Panel, SectionHeader } from "@/components/ui/Workspace";
import {
  metrics,
  unit,
  manual,
  dates,
  allowed,
  type LabItem,
  type Protocol,
} from "@/lib/labContract";
import { Wizard, Method, methods } from "./Wizard";
import { Findings, Calendar, type Send } from "./Readings";
import "./lab.css";
type Data = {
  source: string;
  today: string;
  item: LabItem | null;
  index: { id: string; title: string; state: string; start: string }[];
};
async function api(query = "", body?: unknown) {
  const r = await fetch(
    "/api/intelligence/experiments" + query,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Request unavailable. Try again shortly.");
  return d;
}
function ProtocolCard({
  item,
  today,
  send,
  edit,
}: {
  item: LabItem;
  today: string;
  send: Send;
  edit: () => void;
}) {
  const { state, protocol: p, rows } = item,
    can = (act: string) => allowed[state].includes(act);
  const last = dates(p).at(-1)!,
    n = rows.filter((d) => d.entry).length,
    total = 2 * p.pairs,
    slot = rows.find((d) => d.day === today);
  return (
    <Panel>
      <div className="lab-row lab-apart">
        <span className="lab-tag">
          {state === "ready"
            ? "Ready for review"
            : state === "insufficient"
              ? "Insufficient data"
              : state}
        </span>
        <small>
          Protocol {item.revision} · {item.source}
        </small>
      </div>
      <h2>{p.title}</h2>
      <p>{p.question}</p>
      {item.approvedAt && (
        <>
          <div className="lab-row lab-apart">
            <b>
              {n}/{total} logged
            </b>
            <small>
              {rows.filter((x) => x.value !== null).length} measured
            </small>
          </div>
          <div className="lab-track">
            <i style={{ width: (n / total) * 100 + "%" }} />
          </div>
        </>
      )}
      {state === "active" && (
        <b>
          {today > last
            ? "Window closed · check your records"
            : slot && !slot.paused
              ? "Today · " +
                (slot.assigned === "A" ? p.a : p.b) +
                (slot.entry ? " · Logged" : " · Entry pending")
              : "No activity today"}
        </b>
      )}
      <div className="lab-box">
        <b>
          {p.quiz ? "Correct answers" : metrics[p.primary][0]} ·{" "}
          {unit(p.primary)}
        </b>
        <p>
          {p.start} – {last} UTC
          <br />
          {methods[p.method]} · {total} days
          {p.gap ? " · washout days between" : ""}
        </p>
      </div>
      <details open={can("edit")}>
        <summary>Protocol &amp; constraints</summary>
        <p>{p.hypothesis}</p>
        <p>
          A · {p.a}
          <br />B · {p.b}
        </p>
        <p>{p.eligibility}</p>
        <p>
          {manual(p.primary) && p.measure + " · "}
          {p.quiz
            ? "First eligible submission per UTC day, scored against one fixed version. Missing results stay missing."
            : metrics[p.primary][1]}{" "}
          {p.secondary && "Secondary · " + metrics[p.secondary][1]}
        </p>
        <p>
          Daily mean A minus B · minimum {p.minimum} per strategy · threshold{" "}
          {p.threshold}{" "}
          {unit(p.primary) === "%" ? "percentage points" : unit(p.primary)}.
          Missing readings are excluded.
        </p>
        <p>
          Need {p.minutes} min per day from {p.available} min before reserves.
          Rest {p.rest}, personal {p.personal}, additional fixed {p.fixed} min.
        </p>
        <small>
          {p.method === "blocked" ? "Seed " + item.seed + " · " : ""}
          {item.interruptions} interruptions ·{" "}
          {item.approvedAt
            ? "Approved " + item.approvedAt
            : "Awaiting approval"}
        </small>
      </details>
      {!item.report && <Method />}
      {state === "ready" && (
        <p>
          Review each date below. Approve only if both strategies fit and all
          dates meet your conditions. Approval locks the protocol. Your schedule
          stays unchanged.
        </p>
      )}
      {state === "paused" && (
        <p>
          Dates through the day you resume stay paused. Assignments never move.
        </p>
      )}
      {state === "completed" && !item.report && (
        <p>
          Check linked records and adherence before the final comparison. A
          corrected source requires a fresh evaluation.
        </p>
      )}
      <div className="lab-row">
        {can("review") && (
          <button className="lab-main" onClick={() => send("review")}>
            Review assignments
          </button>
        )}
        {can("edit") && <button onClick={edit}>Edit protocol</button>}
        {can("activate") && (
          <button
            className="lab-main"
            onClick={() => send("activate", { confirm: "START" })}
          >
            Approve protocol
          </button>
        )}
        {can("pause") && <button onClick={() => send("pause")}>Pause</button>}
        {can("resume") && today <= last && (
          <button onClick={() => send("resume")}>Resume</button>
        )}
        {can("complete") && today > last && (
          <button className="lab-main" onClick={() => send("complete")}>
            Complete experiment
          </button>
        )}
        {can("evaluate") && !item.report && (
          <button className="lab-main" onClick={() => send("evaluate")}>
            Evaluate results
          </button>
        )}
        {can("cancel") && (
          <button
            onClick={() => {
              if (
                confirm(
                  "Stop this comparison permanently? Existing daily plans will stay unchanged.",
                )
              )
                send("cancel");
            }}
          >
            Cancel experiment
          </button>
        )}
        <button
          onClick={() => {
            if (
              confirm(
                "Delete this experiment, observations and results? This cannot be undone.",
              )
            )
              send("delete");
          }}
        >
          Delete
        </button>
      </div>
    </Panel>
  );
}
export default function Lab() {
  const [data, set] = useState<Data>(),
    [busy, work] = useState(""),
    [error, fail] = useState(""),
    [mode, change] = useState<"view" | "new" | "edit">("view"),
    [link, offer] = useState("");
  const item = data?.item;
  useEffect(() => {
    let live = true;
    const target = new URLSearchParams(location.search).get("trial");
    api()
      .then(async (d) => {
        if (target && d.index.some((x: { id: string }) => x.id === target))
          d.item = (await api("?id=" + target)).item;
        return d;
      })
      .then((d) => {
        if (live) set(d);
      })
      .catch(() => {
        if (live) fail("Could not load experiments. Refresh to try again.");
      });
    return () => {
      live = false;
    };
  }, []);
  async function run(
    id?: string,
    action?: string,
    extra?: Record<string, unknown>,
  ) {
    work(action === "evaluate" ? "Calculating results…" : "Checking records…");
    fail("");
    offer("");
    try {
      if (action) {
        const r = await api("", {
          action,
          ...(action === "create" ? {} : { id, version: item?.version }),
          ...extra,
        });
        id = r.id;
        if (r.proposal)
          offer(
            "/planner?optimize=1&date=" + r.date + "&proposal=" + r.proposal,
          );
      }
      const next = await api(id ? "?view=index" : "");
      if (id) next.item = (await api("?id=" + id)).item;
      set(next);
      change("view");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Refresh and try again.");
    } finally {
      work("");
    }
  }
  const send: Send = (a, extra) => void run(item?.id, a, extra);
  const save = (protocol: Protocol) =>
    send(mode === "edit" ? "edit" : "create", { protocol });
  return (
    <Workspace className="lab">
      <header className="lab-banner">
        <Image
          unoptimized
          src="/aurora/experiment.webp"
          width={180}
          height={180}
          alt=""
        />
        <div className="os-kicker">
          Personal intelligence · {data?.source ?? "Experiments"}
        </div>
        <h1>Experiment Lab</h1>
        <p>Compare two routines, one day at a time.</p>
        {data && item && mode === "view" && (
          <button
            disabled={!!busy}
            className="lab-main"
            onClick={() => {
              change("new");
              fail("");
              offer("");
            }}
          >
            <Plus size={16} />
            New experiment
          </button>
        )}
      </header>
      {busy && (
        <p className="lab-toast" role="status">
          {busy}
        </p>
      )}
      {error && (
        <div className="lab-toast lab-row" role="alert">
          {error}
          <button onClick={() => run(item?.id)}>Refresh</button>
          <button onClick={() => fail("")}>Dismiss</button>
        </div>
      )}
      {link && (
        <Link className="lab-toast" href={link}>
          Proposal ready · Review in My Day →
        </Link>
      )}
      {!data && !error && <p role="status">Opening experiments…</p>}
      {data && (
        <fieldset disabled={!!busy}>
          {data.index.length > 0 && mode === "view" && (
            <div className="lab-row lab-index">
              <FlaskConical size={18} />
              <select
                aria-label="Experiments and archive"
                value={item?.id}
                onChange={(e) => run(e.target.value)}
              >
                {["Experiments", "Archive"].map((group, i) => (
                  <optgroup key={group} label={group}>
                    {data.index
                      .filter(
                        (x) =>
                          Number(
                            [
                              "cancelled",
                              "evaluated",
                              "completed",
                              "insufficient",
                            ].includes(x.state),
                          ) === i,
                      )
                      .map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.title} · {x.start} · {x.state}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
              <button
                onClick={() => run(item?.id)}
                aria-label="Refresh records"
              >
                <RefreshCw size={16} />
              </button>
            </div>
          )}
          {mode !== "view" || !item ? (
            <Wizard
              initial={mode === "edit" ? item?.protocol : undefined}
              close={
                item
                  ? () => {
                      change("view");
                      fail("");
                    }
                  : undefined
              }
              today={data.today}
              save={save}
            />
          ) : (
            <div className="lab-layout" key={item.id}>
              <div className="lab-stack">
                {item.report && (
                  <Link href={"/memory?trial=" + item.id}>
                    Review as a memory →
                  </Link>
                )}
                <ProtocolCard
                  item={item}
                  today={data.today}
                  send={send}
                  edit={() => change("edit")}
                />
              </div>
              <div className="lab-stack">
                {item.report && <Findings item={item} send={send} />}
                {item.rows.length ? (
                  <Calendar item={item} today={data.today} send={send} />
                ) : (
                  <Panel>
                    <SectionHeader
                      title={
                        item.state === "draft"
                          ? "Before your first day"
                          : "Experiment stopped"
                      }
                    />
                    {item.state === "draft" && (
                      <p>
                        Review assignments to check time reserves and preview
                        each date. Nothing starts until you approve.
                      </p>
                    )}
                  </Panel>
                )}
              </div>
            </div>
          )}
        </fieldset>
      )}
    </Workspace>
  );
}
