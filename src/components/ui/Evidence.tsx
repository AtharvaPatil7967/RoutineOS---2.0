import type { ReactNode } from "react";
import { Panel, SectionHeader } from "./Workspace";
import { Button } from "./Controls";

export type EvidenceKind =
  | "Observation"
  | "Estimate"
  | "Hypothesis"
  | "Experimental result"
  | "Unavailable";
export function EvidenceCard({
  kind,
  title,
  source,
  children,
}: {
  kind: EvidenceKind;
  title: string;
  source: string;
  children: ReactNode;
}) {
  return (
    <Panel className="os-stack">
      <div className="os-kicker">{kind}</div>
      <SectionHeader title={title} />
      {children}
      <small>{source}</small>
    </Panel>
  );
}
export function InsightCard({
  title,
  evidence,
  children,
}: {
  title: string;
  evidence: string;
  children: ReactNode;
}) {
  return (
    <EvidenceCard title={title} source={evidence} kind="Hypothesis">
      {children}
    </EvidenceCard>
  );
}
export function RecommendationCard({
  title,
  basis,
  children,
}: {
  title: string;
  basis: string;
  children: ReactNode;
}) {
  return (
    <Panel className="os-stack">
      <span className="os-kicker">Recommendation</span>
      <SectionHeader title={title} />
      {children}
      <small>{basis}</small>
    </Panel>
  );
}
export function Indicator({
  type,
  status,
}: {
  type: "Data" | "Model" | "Prediction" | "Tool";
  status: string;
}) {
  return (
    <span className="os-indicator">
      <strong>{type}</strong> · {status}
    </span>
  );
}
export function Uncertainty({
  low,
  high,
  unit,
  method,
}: {
  low: number;
  high: number;
  unit: string;
  method: string;
}) {
  return (
    <span className="os-range">
      {method} · {low}–{high} {unit}
    </span>
  );
}
export function Proposal({
  change,
  onReview,
}: {
  change: string;
  onReview: () => void;
}) {
  return (
    <div className="os-stack">
      <p>{change}</p>
      <Button onClick={onReview}>Review changes</Button>
    </div>
  );
}
