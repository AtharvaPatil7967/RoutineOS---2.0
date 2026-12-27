"use client";
import { type ReactNode } from "react";
import {
  ComposedChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Line,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

export type Point = {
  label: string;
  observed: number | null;
  estimate?: number;
  range?: [number, number];
  target?: number;
  prior?: number;
  variant?: number;
  outcome?: number;
};
const series = {
  observed: ["Observed", "var(--os-primary)", "", "circle"],
  target: ["Target", "var(--os-warning)", "2 4", "square"],
  estimate: ["Estimate", "var(--os-intel)", "7 4", "triangle"],
  prior: ["Previous", "var(--os-muted)", "3 3", "diamond"],
  variant: ["Variant B", "var(--os-info)", "8 3 2 3", "square"],
  outcome: ["Outcome", "var(--os-success)", "", "diamond"],
} as const;
type Key = keyof typeof series;
function Marker({
  seriesKey,
  cx,
  cy,
}: {
  seriesKey: Key;
  cx?: number;
  cy?: number;
}) {
  if (cx == null || cy == null || !Number.isFinite(cy)) return null;
  const shape = series[seriesKey][3];
  return (
    <g
      transform={`translate(${cx},${cy})`}
      stroke={series[seriesKey][1]}
      fill="var(--os-surface)"
    >
      {shape === "circle" ? (
        <circle r={3} />
      ) : (
        <path
          d={
            shape === "triangle"
              ? "M0 -4 L4 3 H-4 Z"
              : shape === "square"
                ? "M-3 -3 H3 V3 H-3 Z"
                : "M0 -4 L4 0 L0 4 L-4 0 Z"
          }
        />
      )}
    </g>
  );
}
export function DataTable({
  headers,
  rows,
  caption,
}: {
  headers: string[];
  rows: ReactNode[][];
  caption: string;
}) {
  return (
    <div className="os-table" tabIndex={0} role="region" aria-label={caption}>
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) =>
                j === 0 ? (
                  <th scope="row" key={j}>
                    {v}
                  </th>
                ) : (
                  <td key={j}>{v}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function ChartFrame({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <figure aria-label={title} className="os-figure">
      {children}
    </figure>
  );
}
export function ChartLegend({
  keys,
  interval,
}: {
  keys: Key[];
  interval: boolean;
}) {
  return (
    <figcaption>
      {keys.map((k) => (
        <span key={k} style={{ color: series[k][1] }}>
          <svg aria-hidden="true" width={24} height={12}>
            <path
              d="M0 6 H24"
              stroke="currentColor"
              strokeDasharray={series[k][2]}
            />
            <Marker seriesKey={k} cx={12} cy={6} />
          </svg>
          {series[k][0]}
        </span>
      ))}
      {interval && <span>Shaded interval</span>}
    </figcaption>
  );
}
export function TimeSeries({
  data,
  title,
  unit,
}: {
  data: Point[];
  title: string;
  unit: string;
}) {
  const keys = (Object.keys(series) as Key[]).filter((k) =>
    data.some((p) => p[k] != null),
  );
  const interval = data.some((p) => p.range);
  return (
    <ChartFrame title={title}>
      <div className="os-chart">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <ComposedChart
            data={data}
            margin={{ left: 0, right: 14, top: 12, bottom: 4 }}
          >
            <CartesianGrid
              vertical={false}
              stroke="var(--os-border)"
              strokeDasharray="3 4"
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={9}
              fontSize={11}
              stroke="var(--os-muted)"
            />
            <YAxis
              width={32}
              tickLine={false}
              axisLine={false}
              fontSize={11}
              stroke="var(--os-muted)"
            />
            <Tooltip
              isAnimationActive={false}
              contentStyle={{
                background: "var(--os-surface)",
                borderColor: "var(--os-border)",
                borderRadius: "var(--os-radius)",
              }}
            />
            {interval && (
              <Area
                name="Interval"
                dataKey="range"
                fill="var(--os-band)"
                stroke="none"
                isAnimationActive={false}
              />
            )}
            {keys.map((k) => (
              <Line
                key={k}
                name={series[k][0]}
                dataKey={k}
                unit={" " + unit}
                stroke={series[k][1]}
                strokeWidth={2.5}
                strokeDasharray={series[k][2]}
                dot={<Marker seriesKey={k} />}
                isAnimationActive={false}
                connectNulls={false}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <ChartLegend keys={keys} interval={interval} />
      <details>
        <summary>View data table</summary>
        <DataTable
          caption={title + " (" + unit + ")"}
          headers={[
            "Day",
            ...keys.map((k) => series[k][0]),
            ...(interval ? ["Interval"] : []),
          ]}
          rows={data.map((p) => [
            p.label,
            ...keys.map((k) => p[k] ?? "Missing"),
            ...(interval ? [p.range?.join("–") ?? "Unavailable"] : []),
          ])}
        />
      </details>
    </ChartFrame>
  );
}
