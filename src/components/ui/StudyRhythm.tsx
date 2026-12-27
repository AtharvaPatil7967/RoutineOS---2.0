import { useId } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Panel, SectionHeader } from "./Workspace";
export default function StudyRhythm({
  days,
  hours,
  logged,
}: {
  days: { label: string; hours: number | null }[];
  hours: number | null;
  logged: number;
}) {
  const id = useId();
  const max = Math.max(1, ...days.map((d) => d.hours ?? 0));
  const points = days.map((d, i) => ({
    x: 50 + i * 100,
    y: 100 - ((d.hours ?? 0) / max) * 100,
    ...d,
  }));
  return (
    <Panel className="os-rhythm">
      <SectionHeader title="Study rhythm">
        <Link className="os-text-link" href="/weekly-analysis">
          This week <ArrowUpRight size={15} />
        </Link>
      </SectionHeader>
      <div className="os-total">
        <strong>
          {hours ?? "—"} <small>hrs</small>
        </strong>
        <span>{logged} of 7 days logged</span>
      </div>
      <figure
        className="os-week au-week"
        aria-label="Study hours this week. A dash indicates missing data."
      >
        <svg
          viewBox="0 0 700 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={id + "-stroke"}
              gradientUnits="userSpaceOnUse"
              x1="0"
              x2="700"
            >
              <stop stopColor="var(--os-primary)" />
              <stop offset=".45" stopColor="var(--au-blue)" />
              <stop offset=".77" stopColor="var(--os-intel)" />
              <stop offset="1" stopColor="var(--au-pink)" />
            </linearGradient>
            <linearGradient
              id={id + "-fill"}
              x1="0"
              y1="0"
              x2="0"
              y2="100"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="var(--au-blue)" stopOpacity=".34" />
              <stop offset="1" stopColor="var(--os-intel)" stopOpacity=".025" />
            </linearGradient>
          </defs>
          {points.map(({ x, y, hours }, i) => {
            const prev = points[i - 1];
            if (hours === null || prev?.hours == null) return null;
            const line =
              "M " +
              prev.x +
              " " +
              prev.y +
              " C " +
              (x - 50) +
              " " +
              prev.y +
              ", " +
              (x - 50) +
              " " +
              y +
              ", " +
              x +
              " " +
              y;
            return (
              <g key={i}>
                <path
                  d={line + " V 100 H " + prev.x + " Z"}
                  fill={"url(#" + id + "-fill)"}
                />
                <path
                  d={line}
                  fill="none"
                  vectorEffect="non-scaling-stroke"
                  strokeWidth="3"
                  stroke={"url(#" + id + "-stroke)"}
                />
              </g>
            );
          })}
        </svg>
        {points.map(({ label, hours, y }) => {
          const detail =
            label + " · " + (hours === null ? "No log" : hours + " h");
          return (
            <button
              className="au-point"
              key={label}
              type="button"
              aria-label={detail}
              title={detail}
            >
              <span>{hours !== null && <i style={{ top: y + "%" }} />}</span>
              {label}
              <b>{hours === null ? "—" : hours + "h"}</b>
              <small aria-hidden="true">{detail}</small>
            </button>
          );
        })}
      </figure>
    </Panel>
  );
}
