import { z } from "zod";
const count = z.number().int().min(0).max(6000);
const text = z.string().min(1).max(420);
const refs = z.array(count).max(6000);
const day = z.iso.date();
const value = z.number().finite().nullable();
const dimension = z.enum([
  "study",
  "planning",
  "habits",
  "focus",
  "sleep",
  "exercise",
  "goals",
  "recovery",
]);
const group = z
  .strictObject({ label: text, n: count, possible: count, value })
  .refine((g) => g.n <= g.possible);
const metric = z
  .strictObject({
    dimension,
    id: text,
    label: text,
    value,
    unit: z.enum([
      "min",
      "h",
      "km",
      "days",
      "sessions",
      "checks",
      "%",
      "targets",
    ]),
    n: count,
    days: count,
    span: count,
    latest: day.nullable(),
    refs,
    method: text,
    state: z.enum(["available", "insufficient", "empty"]),
  })
  .refine(
    (m) =>
      m.days <= m.span &&
      (m.state === "available") === (m.value !== null) &&
      (m.unit !== "%" || m.value === null || (m.value >= 0 && m.value <= 100)),
  );
const rho = z.number().min(-1).max(1).nullable();
const finding = z
  .strictObject({
    id: z.enum([
      "weekpart",
      "study",
      "variation",
      "planning",
      "habits",
      "focus",
      "sleepStudy",
      "exerciseStudy",
      "planLoad",
      "focusLength",
      "habitStudy",
    ]),
    dimension,
    label: text,
    unit: z.enum(["min", "pp", "sessions/day", "ρ"]),
    category: z.enum([
      "insufficient",
      "difference",
      "association",
      "inconclusive",
    ]),
    effect: value,
    threshold: z.number().positive(),
    groups: z.array(group).min(1).max(2),
    sensitivity: z.tuple([rho, rho]).nullable(),
    method: text,
    limitation: text,
    refs,
    statement: text,
    n: count,
    version: z.literal("4.0.0"),
    source: z.enum(["synthetic", "user-entered"]),
    createdAt: z.iso.datetime({ offset: true }),
    asOf: z.iso.datetime(),
    start: day,
    end: day,
  })
  .refine((f) => {
    const [a, b] = f.groups;
    if (f.n !== a.n + (b?.n ?? 0) || f.start > f.end) return false;
    if (f.unit === "ρ") {
      if (
        b ||
        a.value !== f.effect ||
        Math.abs(f.effect ?? 0) > 1 ||
        f.category === "difference"
      )
        return false;
      const enough = a.n >= 20 && a.n * 2 >= a.possible;
      const stable =
        f.effect !== null &&
        Math.abs(f.effect) >= 0.35 &&
        f.sensitivity?.every(
          (v) => v !== null && v * f.effect! > 0 && Math.abs(v) >= 0.15,
        );
      return (
        f.category ===
        (!enough ? "insufficient" : stable ? "association" : "inconclusive")
      );
    }
    if (!b) return false;
    const part = f.id === "weekpart";
    if (
      a.n < (part ? 4 : 5) ||
      b.n < (part ? 2 : 5) ||
      a.n * 2 < a.possible ||
      b.n * 2 < b.possible
    )
      return f.category === "insufficient" && f.effect === null;
    return (
      a.value !== null &&
      b.value !== null &&
      f.effect !== null &&
      Math.abs(a.value - b.value - f.effect) < 0.001 &&
      f.category ===
        (Math.abs(f.effect) >= f.threshold ? "difference" : "inconclusive")
    );
  });
export const twinSchema = z
  .strictObject({
    version: z.literal("4.0.0"),
    state: z.enum(["invalid", "empty", "stale", "available", "insufficient"]),
    latest: day.nullable(),
    metrics: z.array(metric).min(1).max(7000),
    findings: z.array(finding).length(11),
    sources: z
      .array(
        z.strictObject({
          day,
          kind: z.enum(["routine", "plan", "habit", "check", "focus", "goal"]),
        }),
      )
      .max(6000),
    trend: z
      .array(
        z.strictObject({
          day,
          value,
          mean: value,
          n: z.number().int().min(0).max(7),
        }),
      )
      .min(1)
      .max(30),
    weekdays: z.array(group).length(7),
  })
  .refine((t) =>
    [t.metrics, t.findings].every(
      (list) =>
        new Set(list.map((x) => x.id)).size === list.length &&
        list.every((x) => x.refs.every((i) => i < t.sources.length)),
    ),
  );
export type Twin = z.infer<typeof twinSchema>;
export type Finding = Twin["findings"][number];
export type Metric = Twin["metrics"][number];
