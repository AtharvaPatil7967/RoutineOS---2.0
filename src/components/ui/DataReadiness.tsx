"use client";
import { useState } from "react";
import type { ReadinessView } from "@/lib/intelligence";
import { EvidenceCard, Indicator } from "./Evidence";
import { Button } from "./Controls";

export function DataReadiness() {
  const [report, setReport] = useState<ReadinessView | null>(null);
  const [state, setState] = useState<
    "idle" | "loading" | "offline" | "capacity" | "ready"
  >("idle");
  async function request(method: "GET" | "POST") {
    setState("loading");
    setReport(null);
    try {
      const response = await fetch("/api/intelligence/readiness", {
        method,
        cache: "no-store",
      });
      const data = await response.json();
      if (response.status === 413) {
        setState("capacity");
        return;
      }
      if (!response.ok || !data.online) throw Error();
      setReport(data.report);
      setState("ready");
    } catch {
      setState("offline");
    }
  }
  return (
    <details
      className="panel os-stack readiness"
      onToggle={(e) => {
        if (e.currentTarget.open && state === "idle") void request("GET");
      }}
    >
      <summary>Data readiness</summary>
      <div className="os-stack">
        <p>
          Check up to 1,100 days of your workspace on this computer. The check
          saves a summary and replaces the previous one. No model is trained.
        </p>
        <div className="actions">
          <Button
            disabled={state === "loading"}
            onClick={() => void request("POST")}
          >
            Check readiness
          </Button>
          {state === "ready" && (
            <Indicator type="Tool" status="Local service online" />
          )}
        </div>
        <div role="status" aria-live="polite">
          {state === "loading" && "Checking local service and records…"}
          {state === "offline" &&
            "Readiness unavailable. Your usual tracking and reports still work. Start the local service or try again."}
          {state === "capacity" &&
            "This history exceeds the local calculation limit. No partial result was saved."}
          {state === "ready" && !report && "No saved check yet."}
        </div>
        {report && (
          <EvidenceCard
            kind={report.quality === "invalid" ? "Unavailable" : "Observation"}
            title={
              report.source === "synthetic"
                ? "Synthetic workspace"
                : "Personal workspace · user entries"
            }
            source={
              "Calculated " +
              report.asOf.slice(0, 16).replace("T", " ") +
              " UTC · Feature version " +
              report.version
            }
          >
            <strong>
              {report.quality === "invalid"
                ? "Invalid data · result not saved"
                : report.accepted === 0
                  ? "No observations yet"
                  : report.quality === "review"
                    ? "Calculated · review the inputs"
                    : "Calculation complete"}
            </strong>
            {report.issues.map((issue) => (
              <p key={issue}>{issue}</p>
            ))}
            <dl className="readiness-stats">
              <div>
                <dt>Recorded days</dt>
                <dd>{report.observed}</dd>
              </div>
              <div>
                <dt>Coverage</dt>
                <dd>{(report.coverage * 100).toFixed(1)}%</dd>
              </div>
              <div>
                <dt>Missing days</dt>
                <dd>{report.missing}</dd>
              </div>
              <div>
                <dt>Feature fields</dt>
                <dd>
                  {report.available} / {report.total}
                </dd>
              </div>
            </dl>
            {report.first && (
              <p>
                Records from {report.first} to {report.last}
              </p>
            )}
            <small>
              Coverage uses {report.start} to {report.end}, including days
              before your account. Feature fields include dates and counts.
            </small>
            <p>{report.categories.join(" · ") || "No recorded categories"}</p>
            {report.source === "synthetic" && (
              <p>Demo results cannot establish personal readiness.</p>
            )}
            <h3>Evidence by future task</h3>
            <ul className="readiness-tasks">
              {report.tasks.map((t) => (
                <li key={t.task}>
                  <strong>{t.task}</strong>
                  <span data-level={t.status.split(" ")[0]}>
                    {t.status.toLowerCase()}
                  </span>
                  <small>Needs {t.need}</small>
                </li>
              ))}
            </ul>
          </EvidenceCard>
        )}
      </div>
    </details>
  );
}
