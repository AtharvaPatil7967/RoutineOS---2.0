import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
type Block = { children: ReactNode; className?: string };
export function Workspace({ children, className = "" }: Block) {
  return <div className={"os-workspace " + className}>{children}</div>;
}
export function Grid({ children, className = "" }: Block) {
  return <div className={"os-grid " + className}>{children}</div>;
}
export function SplitPanel({ children, className = "" }: Block) {
  return <div className={"os-split " + className}>{children}</div>;
}
export function Panel({ children, className = "" }: Block) {
  return <section className={"os-panel " + className}>{children}</section>;
}
export function PageHeader({
  title,
  context,
  children,
}: {
  title: string;
  context?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="os-page-title">
      {context}
      <h1>{title}</h1>
      {children}
    </header>
  );
}
export function SectionHeader({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  children?: ReactNode;
}) {
  return (
    <header className="os-section">
      <h2>
        {Icon && <Icon size={19} />}
        {title}
      </h2>
      {children}
    </header>
  );
}
export function Metric({
  title,
  value,
  unit,
  icon: Icon,
}: {
  title: string;
  value: number | null | undefined;
  unit: string;
  icon: LucideIcon;
}) {
  return (
    <div className="os-metric">
      <span>
        <Icon size={17} />
        {title}
      </span>
      <strong key={String(value)}>
        {value == null ? (
          <span className="os-none">Unlogged</span>
        ) : (
          <>
            {value} <small>{unit}</small>
          </>
        )}
      </strong>
    </div>
  );
}
export function Change({
  delta,
  unit,
}: {
  delta: number | null;
  unit: string;
}) {
  if (delta == null) return <span>Comparison unavailable</span>;
  if (delta === 0) return <span>No change</span>;
  return (
    <span className="os-change">
      {delta > 0 ? "↑ Up +" : "↓ Down −"}
      {Math.abs(delta)} {unit}
    </span>
  );
}
export function Progress({
  percent,
  label,
}: {
  percent: number;
  label: string;
}) {
  return (
    <div
      className="os-progress"
      role="progressbar"
      aria-label={label}
      aria-valuetext={Math.round(percent) + "%"}
      title={label + " · " + Math.round(percent) + "%"}
      aria-valuenow={Math.max(0, Math.min(100, percent))}
    >
      <div
        style={{
          transform: "scaleX(" + Math.max(0, Math.min(1, percent / 100)) + ")",
        }}
      />
    </div>
  );
}
export function Feedback({
  kind,
  children,
}: Block & {
  kind: "loading" | "empty" | "error" | "toast" | "offline" | "unavailable";
}) {
  return (
    <div
      className="os-feedback"
      data-kind={kind}
      aria-busy={kind === "loading"}
      role={kind === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
