"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Network } from "lucide-react";
import { shift } from "@/lib/behavior";
import { applies, type ContextItem } from "@/lib/memoryContract";
export async function memoryApi(query = "", body?: unknown) {
  const response = await fetch(
    "/api/intelligence/memory" + query,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const d = await response.json();
  if (!response.ok)
    throw Error(d.error || "Memory unavailable. Refresh and try again.");
  return d;
}
export function MemorySummary() {
  const [summary, set] = useState<{ review: number; proposed: number }>();
  useEffect(() => {
    let live = true;
    memoryApi("?view=summary")
      .then((d) => {
        if (live) set(d);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return (
    <Link
      className="os-kicker"
      href="/memory"
      style={{
        display: "flex",
        gap: 8,
        alignItems: "center",
        flexWrap: "wrap",
      }}
    >
      <Network size={16} />
      Memory and Knowledge
      {summary && (summary.review || summary.proposed)
        ? " · " +
          summary.review +
          " need attention · " +
          summary.proposed +
          " proposed"
        : ""}
    </Link>
  );
}
export function MemoryTools({
  day,
  simulation,
  length = 1,
}: {
  day: string;
  length?: number;
  simulation?: (topic: string, value: number) => void;
}) {
  const [items, set] = useState<ContextItem[]>([]),
    [message, note] = useState(""),
    [url, link] = useState(""),
    [busy, work] = useState(false);
  const mode = simulation ? "simulation" : "planner";
  const query = "?view=context&workspace=" + mode + "&day=" + day;
  useEffect(() => {
    let live = true;
    memoryApi(query)
      .then((d) => {
        if (live) set(d.items);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [query]);
  async function apply(m: ContextItem) {
    work(true);
    note("");
    link("");
    try {
      if (simulation) {
        if (
          !Array.from({ length }, (_, i) => shift(day, i)).every(
            (x) => x <= m.expires && applies(m.context, x),
          )
        )
          throw Error("Choose a shorter window within this memory’s scope.");
        const current = (await memoryApi(query)).items as ContextItem[];
        if (!current.some((x) => x.id === m.id && x.version === m.version))
          throw Error("Memory changed. Refresh before using it.");
        simulation(m.topic, +m.value);
        note(
          "Copied into the draft. Check the daily allocation before calculating.",
        );
      } else {
        const d = await memoryApi("", {
          action: "preview",
          day,
          id: m.id,
          version: m.version,
          confirm: "PREVIEW",
        });
        link("/planner?optimize=1&date=" + d.date + "&proposal=" + d.proposal);
      }
    } catch (e) {
      note(e instanceof Error ? e.message : "Refresh to try again.");
    } finally {
      work(false);
    }
  }
  if (!items.length) return null;
  return (
    <details className="os-panel">
      <summary style={{ cursor: "pointer" }}>
        Approved memory · {items.length}
      </summary>
      <p>
        {simulation
          ? "Copy a numeric setting to this draft for all selected days."
          : "Create a separate proposal from the saved day. Review in the optimizer before applying."}
      </p>
      {items.map((m) => (
        <div key={m.id} style={{ paddingBlock: 10 }}>
          <b>{m.label}</b>
          <p>
            {m.source} · {m.context} · {m.reasons.join(" · ")}
          </p>
          <small>{m.limitation}</small>
          <div>
            <button
              disabled={busy}
              style={{
                padding: "8px 0",
                color: "var(--os-intel)",
                fontWeight: 600,
                cursor: "pointer",
              }}
              onClick={() => apply(m)}
            >
              {simulation ? "Copy to draft" : "Preview in My Day"} →
            </button>
          </div>
        </div>
      ))}
      {message && <p role="status">{message}</p>}
      {url && (
        <Link
          href={url}
          prefetch={false}
          onClick={(e) => {
            e.preventDefault();
            window.location.assign(url);
          }}
        >
          Open pending proposal →
        </Link>
      )}{" "}
      <Link href="/memory">Inspect memories</Link>
    </details>
  );
}
