import { z } from "zod";
const key = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const text = z.string().trim().min(1).max(160);
const days = z.number().int().min(1).max(365);
export const scopes = ["all", "weekdays", "weekends"] as const;
const context = z.enum(scopes);
export type Scope = z.infer<typeof context>;
export const topics = [
  "Study window",
  "Study block",
  "Personal reserve",
  "Knowledge",
  "Goal context",
] as const;
export const input = z
  .strictObject({ topic: z.enum(topics), value: text, context, days })
  .superRefine((m, ctx) => {
    const invalid = () =>
      ctx.addIssue({
        code: "custom",
        message:
          "Use early or late, or a positive whole number of minutes up to 480.",
      });
    if (m.topic === "Study window" && !["early", "late"].includes(m.value))
      invalid();
    if (
      ["Study block", "Personal reserve"].includes(m.topic) &&
      (!/^[1-9]\d{0,2}$/.test(m.value) || +m.value > 480)
    )
      invalid();
  });
export type Input = z.infer<typeof input>;
export const kinds = [
  "Goal",
  "Project",
  "Skill",
  "Milestone",
  "Task",
  "Resource",
  "Objective",
  "Assessment",
  "Decision",
  "Strategy",
  "Experiment",
  "Memory",
] as const;
export type Kind = (typeof kinds)[number];
const work = [
  "Goal",
  "Project",
  "Skill",
  "Milestone",
  "Task",
  "Objective",
] as const;
const hierarchy: Partial<Record<Kind, readonly Kind[]>> = {
  Skill: ["Goal", "Project", "Skill"],
  Assessment: ["Objective"],
  Objective: ["Skill", "Milestone", "Project", "Goal"],
  Project: ["Goal", "Skill"],
  Milestone: ["Goal", "Project", "Skill"],
  Task: ["Objective", "Milestone", "Project", "Skill", "Goal"],
};
export const relations = [
  "PART_OF",
  "CONTRIBUTES_TO",
  "REQUIRES",
  "DEPENDS_ON",
  "RELATED_TO",
  "SUPPORTED_BY",
  "PREFERS",
  "APPLIES_TO",
  "PRODUCES",
  "SUPERSEDES",
] as const;
export type Relation = (typeof relations)[number];
export const directed = [
  "PART_OF",
  "CONTRIBUTES_TO",
  "REQUIRES",
  "DEPENDS_ON",
  "SUPERSEDES",
];
export function compatible(a: Kind, b: Kind, r: Relation) {
  const goals: readonly Kind[] = work;
  switch (r) {
    case "PART_OF":
      return !!hierarchy[a]?.includes(b);
    case "CONTRIBUTES_TO":
      return goals.includes(a) && a !== "Goal" && b === "Goal";
    case "REQUIRES":
      return (
        goals.includes(a) &&
        ["Resource", "Skill", "Task", "Milestone", "Objective"].includes(b)
      );
    case "DEPENDS_ON":
      return goals.includes(a) && goals.includes(b);
    case "SUPPORTED_BY":
      return (
        ["Memory", "Strategy", "Goal"].includes(a) &&
        ["Experiment", "Resource", "Memory"].includes(b)
      );
    case "PREFERS":
      return a === "Memory" && b === "Strategy";
    case "APPLIES_TO":
      return (
        ["Strategy", "Memory", "Experiment"].includes(a) && goals.includes(b)
      );
    case "PRODUCES":
      return ["Task", "Project", "Experiment"].includes(a) && b === "Resource";
    case "SUPERSEDES":
      return a === b && a !== "Memory";
    case "RELATED_TO":
      return true;
  }
}
const node = { id: key, version: z.number().int().positive() };
const edge = {
  fromId: key,
  toId: key,
  relation: z.enum(relations),
  proof: text,
};
export const actionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("controls"),
    collection: z.boolean(),
    use: z.boolean(),
    version: z.number().int().nonnegative(),
  }),
  z.strictObject({ action: z.literal("write"), input }),
  z.strictObject({ action: z.literal("edit"), ...node, input }),
  z.strictObject({
    action: z.enum([
      "confirm",
      "activate",
      "disable",
      "reject",
      "delete",
      "reopen",
    ]),
    ...node,
  }),
  z.strictObject({ action: z.literal("supersede"), ...node, keep: key }),
  z.strictObject({ action: z.literal("scope"), ...node, context }),
  z.strictObject({
    action: z.literal("feedback"),
    ...node,
    event: z.enum(["followed", "not followed", "correction", "outcome"]),
    minutes: z.number().int().min(0).max(1440).optional(),
  }),
  z.strictObject({
    action: z.literal("candidate"),
    origin: z.enum(["experiment", "goal", "recovery"]),
    ref: key,
  }),
  z.strictObject({ action: z.literal("twin") }),
  z.strictObject({
    action: z.literal("node"),
    kind: z.enum([
      "Goal",
      "Skill",
      "Project",
      "Milestone",
      "Task",
      "Resource",
      "Strategy",
    ]),
    label: text,
  }),
  z.strictObject({
    action: z.literal("link"),
    origin: z.enum(["goal", "task", "experiment"]),
    ref: key,
    index: z.number().int().min(0).max(15).optional(),
  }),
  z.strictObject({ action: z.literal("rename"), ...node, label: text }),
  z.strictObject({ action: z.enum(["connect", "validate"]), ...edge }),
  z.strictObject({ action: z.literal("unlink"), id: key }),
  z.strictObject({
    action: z.literal("preview"),
    ...node,
    confirm: z.literal("PREVIEW"),
    day: z.iso.date(),
  }),
]);
export type Action = z.infer<typeof actionSchema>;
export const querySchema = z.strictObject({
  view: z
    .enum(["list", "graph", "context", "sources", "summary"])
    .default("list"),
  id: key.optional(),
  q: z.string().trim().max(80).default(""),
  kind: z.enum(kinds).optional(),
  depth: z.coerce.number().int().min(1).max(4).default(2),
  limit: z.coerce.number().int().min(1).max(40).default(24),
  workspace: z.enum(["planner", "simulation", "review"]).default("review"),
  day: z.iso.date().optional(),
  mode: z.enum(["all", "dependencies", "actions"]).default("all"),
});
export type Query = z.infer<typeof querySchema>;
export type Evidence = {
  algorithm: "9.0";
  category: string;
  topic: string;
  value: string;
  context: Scope;
  expires: string;
  verified: string;
  confirmed?: string;
  start: string;
  end: string;
  n: number;
  method: string;
  limitation: string;
  result: string;
  fingerprint: string;
  details?: Record<string, string | number | null>;
  refs?: string[];
  events: { at: string; event: string; minutes?: number; version: number }[];
};
export type RecordView = {
  id: string;
  label: string;
  kind: Kind;
  state: string;
  status: string;
  origin: string;
  source: string;
  ref: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  conflicts: string[];
  data: Evidence | null;
};
export type Edge = {
  id: string;
  fromId: string;
  toId: string;
  relation: Relation;
  proof: string;
};
export type Network = {
  nodes: RecordView[];
  edges: Edge[];
  truncated: boolean;
};
export type Controls = { collection: boolean; use: boolean; version: number };
export type Library = {
  items: RecordView[];
  controls: Controls;
  source: string;
  today: string;
  decisions: { id: string; state: string; at: string; proposal: string }[];
};
export type Source = {
  ref: string;
  label: string;
  origin: "goal" | "experiment" | "recovery" | "task";
  index?: number;
};
export type ContextItem = {
  id: string;
  version: number;
  label: string;
  category: string;
  topic: string;
  value: string;
  context: Scope;
  origin: string;
  ref: string | null;
  limitation: string;
  verified: string;
  expires: string;
  reasons: string[];
  score: number;
  fingerprint: string;
  source: string;
};
export const transitions: Record<string, string[]> = {
  PROPOSED: ["confirm", "reject", "disable"],
  USER_CONFIRMED: ["activate", "disable", "reject"],
  ACTIVE: ["disable"],
  DISABLED: ["reopen"],
  REJECTED: ["reopen"],
  SUPERSEDED: [],
  STALE: [],
};
export function applies(scope: Scope, day: string) {
  const weekend = [0, 6].includes(new Date(day + "T00:00:00Z").getUTCDay());
  return scope === "all" || scope === (weekend ? "weekends" : "weekdays");
}
export function plannable(d: Evidence) {
  return (
    d.category === "Preference" ||
    d.category === "Constraint" ||
    (d.category === "Experiment finding" && d.result === "SUPPORTED_DIFFERENCE")
  );
}
export function contradiction(a: Evidence, b: Evidence) {
  return (
    a.topic === b.topic &&
    a.value !== b.value &&
    plannable(a) &&
    plannable(b) &&
    (a.context === "all" || b.context === "all" || a.context === b.context)
  );
}
export function states(items: RecordView[], today: string) {
  const live = items.filter((m) => {
    if (m.data && m.data.expires < today) m.status = "STALE";
    return m.data && ["USER_CONFIRMED", "ACTIVE"].includes(m.status);
  });
  for (const m of live) {
    m.conflicts = live
      .filter((x) => x.id !== m.id && contradiction(x.data!, m.data!))
      .map((x) => x.id);
    if (m.conflicts.length) m.status = "CONFLICTED";
  }
  return items;
}
export function rank(
  items: RecordView[],
  day: string,
  today: string,
  workspace: Query["workspace"],
  near?: Set<string>,
): ContextItem[] {
  return items
    .flatMap((m) => {
      const d = m.data;
      if (
        !d ||
        m.status !== "ACTIVE" ||
        !d.confirmed ||
        d.expires < day ||
        !applies(d.context, day) ||
        !d.fingerprint
      )
        return [];
      if (workspace !== "review" && !plannable(d)) return [];
      if (
        workspace === "simulation" &&
        !["Study block", "Personal reserve"].includes(d.topic)
      )
        return [];
      if (near && !near.has(m.id) && !plannable(d)) return [];
      const reasons = ["Approved", "Current evidence"];
      let score = 2;
      if (near?.has(m.id)) {
        score += 4;
        reasons.push("Connected to selection");
      }
      if (d.context !== "all") {
        score += 2;
        reasons.push("Matches day type");
      }
      if (Date.parse(today) - Date.parse(d.verified) < 86400000 * 30) {
        score++;
        reasons.push("Verified within 30 days");
      }
      if (m.ref) {
        score++;
        reasons.push("Linked source");
      }
      return [
        {
          id: m.id,
          version: m.version,
          source: m.source,
          origin: m.origin,
          ref: m.ref,
          label: m.label,
          category: d.category,
          topic: d.topic,
          value: d.value,
          verified: d.verified,
          expires: d.expires,
          context: d.context,
          fingerprint: d.fingerprint,
          limitation: d.limitation,
          score,
          reasons,
        },
      ];
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, 8);
}
