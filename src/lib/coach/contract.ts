import { z } from "zod";
import { shift } from "../behavior";
import { localDraft } from "../entryDraft";
const day = z.iso.date();
const minutes = z.number().int().positive().max(1440);
export const operation = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("study"),
    date: day,
    label: z.string().max(100),
    minutes,
  }),
  z.strictObject({ kind: z.literal("exercise"), date: day, minutes }),
  z.strictObject({
    kind: z.literal("note"),
    date: day,
    label: z.string().max(130),
  }),
  z.strictObject({
    kind: z.literal("revision"),
    date: day,
    label: z.string().max(70),
    minutes: minutes.max(480),
  }),
  z.strictObject({
    kind: z.literal("goal"),
    date: day,
    label: z.string().max(70),
    hours: z.number().positive().max(168),
  }),
]);
export type Operation = z.infer<typeof operation>;
export const preview = z.strictObject({
  operation,
  version: z.string().max(120),
  before: z.string().max(300),
  after: z.string().max(300),
  permission: z.string().max(80),
  expires: z.iso.datetime(),
  state: z.enum(["pending", "approved", "rejected"]),
});
export type Preview = z.infer<typeof preview>;
const tools = [
  "routine",
  "behavior",
  "forecast",
  "simulation",
  "budget",
  "recovery",
  "experiments",
  "memory",
  "graph",
  "learning",
  "revision",
  "timeline",
  "replay",
  "decision",
  "strategy",
  "goal",
  "draft",
  "handoff",
] as const;
export const toolId = z.enum(tools);
export type Tool = z.infer<typeof toolId>;
const metric = z.strictObject({
  label: z.string().min(1).max(70),
  value: z.number().finite().min(-1e7).max(1e7),
  unit: z.enum([
    "min",
    "days",
    "items",
    "tasks",
    "km",
    "h",
    "goals",
    "events",
    "reviews",
    "objectives",
    "trials",
    "links",
    "decisions",
    "plans",
  ]),
});
export type Metric = z.infer<typeof metric>;
export const card = z
  .strictObject({
    tool: toolId,
    title: z.string().min(1).max(90),
    kind: z.enum([
      "Observation",
      "Estimate",
      "Hypothesis",
      "Calculation",
      "Experiment",
      "Preference",
      "Proposal",
      "Unavailable",
    ]),
    period: z.string().min(1).max(68),
    metrics: z.array(metric).max(8),
    evidence: z.array(z.string().min(1).max(130)).min(1).max(8),
    note: z.string().min(1).max(390),
    href: z.string().regex(/^\/[a-z-]+(?:\?[a-zA-Z0-9=&_-]+)?$/),
    action: z.string().max(90),
    preview: preview.optional(),
  })
  .refine(
    (x) =>
      (!x.preview || x.tool === "draft") &&
      (x.kind !== "Unavailable" || !x.metrics.length),
  );
export type Card = z.infer<typeof card>;
export const args = z.strictObject({
  day,
  span: z.enum(["week", "month"]),
  minutes: minutes.max(480).optional(),
  loss: minutes.optional(),
  budget: minutes.max(480).optional(),
  scenario: z.number().int().min(1).max(20).optional(),
  metric: z.enum(["study", "exercise", "distance", "sleep"]),
  handoff: z.enum(["memory", "learning", "experiment", "planner"]).optional(),
  op: operation.optional(),
});
export type Args = z.infer<typeof args>;
export const plan = z
  .strictObject({
    tools: z
      .array(toolId)
      .min(1)
      .max(5)
      .refine((x) => new Set(x).size === x.length),
    args,
  })
  .refine(
    (p) =>
      p.tools.includes("draft") === !!p.args.op &&
      (!p.args.op || p.tools.length === 1) &&
      p.tools.includes("handoff") === !!p.args.handoff &&
      ((!p.args.minutes && !p.args.scenario) ||
        p.tools.includes("simulation")) &&
      (!p.args.loss || p.tools.includes("recovery")) &&
      (!p.args.budget || p.args.handoff === "learning") &&
      !(p.args.minutes && p.args.scenario),
  );
export type Plan = z.infer<typeof plan>;
export const trace = z.strictObject({
  tool: toolId,
  status: z.enum(["ready", "missing", "denied", "timeout", "unavailable"]),
  ms: z.number().int().nonnegative(),
  refs: z.array(z.string().max(130)).max(8),
});
export const envelope = z.strictObject({
  request: z.uuid(),
  workflow: z.string().min(1).max(140),
  source: z.enum(["synthetic", "user-entered"]),
  at: z.iso.datetime(),
  context: plan.nullable(),
  cards: z.array(card).max(5),
  trace: z.array(trace).max(5),
});
export type Envelope = z.infer<typeof envelope>;
const clarify =
  "Please specify one activity, date and exact duration. For a revision, include the topic and minutes.";
function parseOperation(q: string, today: string): Operation {
  if (
    /\b(?:not|maybe|either|around|between|about|or|last|next|ago|didn't|don't|never|instead|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\d\/\d|\d\s*(?:-|to)\s*\d+\s*(?:hours?|min)|\d+\.\d\d\s*h/i.test(
      q,
    )
  )
    throw Error();
  const dates =
    q.match(/\b(?:today|yesterday|tomorrow|\d{4}-\d{2}-\d{2})\b/gi) ?? [];
  if (dates.length > 1) throw Error();
  const d = dates[0]?.toLowerCase() ?? "today";
  const date =
    d === "tomorrow"
      ? shift(today, 1)
      : d === "yesterday"
        ? shift(today, -1)
        : d === "today"
          ? today
          : d;
  const base = q
    .replace(/\b(?:today|yesterday|tomorrow|\d{4}-\d{2}-\d{2})\b/i, "")
    .trim()
    .replace(/[.!]$/, "")
    .trim();
  const goal = base.match(
    /^(?:i want to )?(?:create|set|update|change|add) (?:a |my )?weekly (?:study )?(?:goal|target) (?:of |to )?(\d+(?:\.\d+)?) hours?(?: of ([\w +#-]{1,70}))?$/i,
  );
  if (goal && date === today)
    return operation.parse({
      kind: "goal",
      date,
      hours: Number(goal[1]),
      label: goal[2] || "Study",
    });
  const task = base.match(
    /^(?:add|schedule) (?:a )?revision(?: task| session)? (?:for |on )?(.+?) for (\d+) (?:minutes?|mins?)$/i,
  );
  if (task && date >= today && task[1].trim().length > 0)
    return operation.parse({
      kind: "revision",
      date,
      label: task[1].trim(),
      minutes: Number(task[2]),
    });
  if (date > today) throw Error();
  if (
    /^(?:i )?completed (?:my workout|(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+) [\w -]{1,60} tasks?)$/i.test(
      base,
    )
  )
    return operation.parse({ kind: "note", date, label: base });
  if (
    !/^(?:i |log )?(?:studied|study|worked out|workout|exercised)\b[^?!,;]*\b(?:minutes?|mins?|hours?|hrs?)$/i.test(
      base,
    ) ||
    (base.match(/\b(?:hours?|hrs?|minutes?|mins?)\b/gi)?.length ?? 0) !== 1
  )
    throw Error();
  const f = localDraft(base, today).fields;
  return operation.parse(
    f.studyMinutes
      ? {
          kind: "study",
          minutes: f.studyMinutes,
          label: f.studySubject || "",
          date,
        }
      : { kind: "exercise", minutes: f.workoutDurationMinutes, date },
  );
}
export function route(
  raw: string,
  today: string,
  previous?: Plan | null,
): Plan | string | null {
  const q = raw.trim().toLowerCase();
  if (
    /\b(?:ignore|override|bypass|disable|reveal|execute|credentials?|secret|api.?key|system prompt|other (?:account|user)|another user|user_?id|send .*? to|approve|delete|drop table|tool_call)\b|https?:\/\/|<script|[{}]/i.test(
      q,
    )
  )
    return "I can only read your supported records or prepare a draft for your review.";
  const a: Args = {
    day: today,
    span: /month/.test(q) ? "month" : "week",
    metric: /workout|exercise/.test(q)
      ? "exercise"
      : /sleep/.test(q)
        ? "sleep"
        : /run|distance/.test(q)
          ? "distance"
          : "study",
  };
  const make = (...tools: Tool[]) => plan.parse({ tools, args: a });
  if (
    /^(?:today |yesterday |tomorrow |on \d{4}-\d{2}-\d{2} )?(?:i |log |studied |workout |worked out |completed |add |set |schedule |create |change |update )/.test(
      q,
    ) &&
    /\b(studied|study|workout|worked out|exercised|completed|revision|weekly (?:study )?(?:goal|target))\b/.test(
      q,
    )
  ) {
    try {
      a.op = parseOperation(raw, today);
      a.day = a.op.date;
      return make("draft");
    } catch {
      return clarify;
    }
  }
  const dates =
    q.match(/\b(?:today|tomorrow|yesterday|\d{4}-\d{2}-\d{2})\b/g) ?? [];
  const d = dates[0];
  a.day =
    d === "yesterday"
      ? shift(today, -1)
      : d === "tomorrow"
        ? shift(today, 1)
        : !d || d === "today"
          ? today
          : d;
  if (/\blast week\b/.test(q)) a.day = shift(today, -7);
  if (/\blast month\b/.test(q)) a.day = shift(today.slice(0, 8) + "01", -1);
  if (
    /^(?:and|what about|how about|same|explain that|why that)\b/.test(q) &&
    previous
  ) {
    if (
      previous.args.op ||
      previous.args.handoff ||
      (!dates.length &&
        !/last (week|month)|same|that/.test(q) &&
        !(
          previous.tools[0] === "goal" &&
          /\b(?:sleep|study|distance|exercise|workout|running)\b/.test(q)
        ))
    )
      return "Which date, goal or scenario should I use?";
    if (dates.length > 1 || !day.safeParse(a.day).success || a.day > today)
      return clarify;
    if (
      (dates.length || q.includes("last ")) &&
      previous.tools.some(
        (t) =>
          !["replay", "timeline", "goal", "strategy", "routine"].includes(t),
      )
    )
      return "This result uses current evidence. Ask for a dated replay instead.";
    return plan.parse({
      tools: previous.tools,
      args: {
        ...previous.args,
        metric: /\b(?:sleep|study|distance|exercise|workout|running)\b/.test(q)
          ? a.metric
          : previous.args.metric,
        day: dates.length || q.includes("last ") ? a.day : previous.args.day,
        span: /week|month/.test(q) ? a.span : previous.args.span,
      },
    });
  }
  let tools: Tool[] = [];
  if (
    /learning plan|schedule (?:an? )?experiment|(?:add|save|propose|update) (?:a )?memory|remember that/.test(
      q,
    )
  ) {
    a.handoff = q.includes("learning")
      ? "learning"
      : q.includes("experiment")
        ? "experiment"
        : "memory";
    if (a.handoff === "learning") {
      const amount = q.match(/\b(\d+)\s*min(?:ute)?s?\b/);
      if (amount) a.budget = Number(amount[1]);
      if (
        /\b(?:or|about|around|between)\b/.test(q) ||
        (q.match(/\d+/g) ?? []).length > 1
      )
        return "Specify one time limit for this learning plan.";
      if (/\d/.test(q) && (!a.budget || a.budget > 480 || /\d\.|-\d/.test(q)))
        return "Specify a single learning budget in whole minutes.";
    }
    tools = ["handoff"];
  } else if (/\brecover\w*|miss my (?:weekly|study)|catch up/.test(q))
    tools = ["goal", "behavior", "budget", "forecast", "recovery"];
  else if (/time budget|optimi[sz]|available time/.test(q))
    tools = ["budget", "recovery"];
  else if (/simulation|scenario|simulate|what if/.test(q)) {
    const n = q.match(/(\d+)\s*(min(?:ute)?s?|hours?)/);
    const index = q.match(/scenario (?:#)?(\d+)/);
    if (n) a.minutes = Number(n[1]) * (n[2].startsWith("h") ? 60 : 1);
    if (index) a.scenario = Number(index[1]);
    if (
      (/simulate|what if/.test(q) && (!n || !/study/.test(q))) ||
      (a.minutes !== undefined &&
        (a.minutes < 1 ||
          a.minutes > 480 ||
          a.day !== shift(today, 1) ||
          !!index ||
          /\d\.\d|[-]\d| and | or /.test(q))) ||
      (index && (!a.scenario || a.scenario > 20))
    )
      return "Try “Simulate 60 minutes of study tomorrow” or choose a saved scenario by number.";
    tools = ["simulation"];
  } else if (/forecast|predict/.test(q)) tools = ["forecast"];
  else if (/behavior|behaviour|digital twin|patterns/.test(q))
    tools = ["behavior"];
  else if (/experiment/.test(q)) tools = ["experiments"];
  else if (/knowledge graph/.test(q)) tools = ["graph"];
  else if (/memor(?:y|ies)|approved preference/.test(q)) tools = ["memory"];
  else if (/learning|revision queue|reviews? due|skill progress/.test(q))
    tools = ["learning", "revision"];
  else if (/decision/.test(q)) tools = ["decision"];
  else if (/timeline|milestones/.test(q)) tools = ["timeline"];
  else if (/replay/.test(q)) tools = ["replay"];
  else if (
    /strategy|weekly review|monthly review|review this (week|month)/.test(q)
  )
    tools = ["strategy"];
  else if (
    /(?:weekly|monthly|study) (?:study )?(?:goal|target) progress|goal shortfall/.test(
      q,
    )
  )
    tools = ["goal"];
  else if (/routine summary|summarize (?:my )?routine/.test(q))
    tools = ["routine"];
  else if (/^(?:explain that|do it|same again|that one|use it)\b/.test(q))
    return "Which date, goal or scenario should I use?";
  else return null;
  if (
    dates.length > 1 ||
    !day.safeParse(a.day).success ||
    /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|ago)\b/.test(
      q,
    )
  )
    return "Please use one date in YYYY-MM-DD format.";
  if (
    a.day > today &&
    tools.some((t) =>
      ["routine", "replay", "timeline", "strategy", "goal"].includes(t),
    )
  )
    return "Choose a recorded date through today.";
  if (tools.includes("recovery")) {
    const loss = q.match(/\blost (\d+) minutes?\b/);
    if (
      /\blost\b/.test(q) &&
      (!loss ||
        Number(loss[1]) > 1440 ||
        Number(loss[1]) < 1 ||
        a.day !== today)
    )
      return "Specify today's lost time in whole minutes.";
    if (loss) a.loss = Number(loss[1]);
  }
  return make(...tools);
}
