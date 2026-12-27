import { z } from "zod";
export const templates = [
  [
    "Data Structures and Algorithms",
    "Graph traversal",
    "Trace breadth-first search",
    "Implement a shortest path search",
  ],
  [
    "Full-Stack Development",
    "API design",
    "Describe HTTP responses",
    "Build and test an endpoint",
  ],
  [
    "Machine Learning",
    "Model evaluation",
    "Identify leakage",
    "Compare held-out results",
  ],
  [
    "Deep Learning",
    "Training loops",
    "Explain gradient updates",
    "Train a small classifier",
  ],
  [
    "Generative AI",
    "Retrieval",
    "Choose a relevance metric",
    "Evaluate a retrieval pipeline",
  ],
  [
    "Agentic AI",
    "Tool orchestration",
    "Describe tool boundaries",
    "Test a local agent with mock tools",
  ],
  [
    "Data Engineering",
    "Data quality",
    "Define a table contract",
    "Validate an ingestion job",
  ],
  [
    "Cloud and DevOps",
    "Delivery pipelines",
    "Explain build stages",
    "Test a local rollback",
  ],
];
const key = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  title = z.string().trim().min(1).max(100),
  day = z.iso.date(),
  num = (n: number) => z.number().int().min(1).max(n);
export const rules = z.strictObject({
  criterion: z.enum(["test", "practical", "milestone"]),
  threshold: num(100).default(80),
  minimum: num(10).default(1),
  priority: num(5).default(3),
  minutes: num(240).default(25),
  deadline: day.nullable().default(null),
});
export type Rules = z.infer<typeof rules>;
export const kinds = ["choice", "boolean", "exact", "recall", "open"] as const;
export const manual = (kind: string) => kind === "recall" || kind === "open";
const normalize = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
const line = z.string().trim().min(1).max(360);
export const question = z
  .strictObject({
    kind: z.enum(kinds),
    prompt: line,
    key: line,
    choices: z.array(title).max(6).default([]),
  })
  .refine((q) =>
    q.kind === "choice"
      ? q.choices.length >= 2 &&
        new Set(q.choices.map(normalize)).size === q.choices.length &&
        q.choices.includes(q.key)
      : !q.choices.length &&
        (q.kind !== "boolean" || ["True", "False"].includes(q.key)),
  );
export type Question = z.infer<typeof question>;
export type Prompt = Omit<Question, "key">;
export const activities = [
  "Lecture",
  "Reading",
  "Practice",
  "Project implementation",
  "Revision",
  "Assessment",
  "Problem solving",
  "Documentation study",
] as const;
export const evidence = [
  "Participation",
  "Self-report",
  "Practical task",
  "Project artifact",
  "Milestone confirmation",
] as const;
export const activity = z
  .strictObject({
    category: z.enum(activities),
    minutes: num(1440),
    date: day,
    completed: z.boolean(),
    task: key.optional(),
    evidence: z.enum(evidence),
    note: z.string().trim().max(360),
    origin: z
      .enum(["DailyRoutine", "FocusSession", "author"])
      .default("author"),
    ref: key.optional(),
  })
  .refine(
    (v) =>
      (v.origin === "author" ? !v.ref : !!v.ref) &&
      (v.evidence === "Participation" || v.note.length > 0) &&
      (![
        "Practical task",
        "Project artifact",
        "Milestone confirmation",
      ].includes(v.evidence) ||
        (v.completed &&
          ["Practice", "Project implementation", "Problem solving"].includes(
            v.category,
          ))),
  );
export type Activity = z.infer<typeof activity>;
export const intervals = z
  .array(num(365))
  .min(1)
  .max(10)
  .refine((a) => a.every((n, i) => !i || n > a[i - 1]));
export const ratings = [
  "Full",
  "Partial",
  "Again",
  "Missed",
  "Reschedule",
  "Dismiss",
] as const;
export type Rating = (typeof ratings)[number];
export type Review = {
  prompt: string;
  minutes: number;
  intervals: number[];
  step: number;
  history: {
    at: string;
    outcome: Rating;
    previous: string;
    due: string;
    intervals: number[];
  }[];
};
const edit = { id: key, version: num(999999) };
export const actionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("starter"),
    goal: title,
    skill: title,
    first: title,
    second: title,
  }),
  z.strictObject({ action: z.literal("objective"), parent: key, title, rules }),
  z.strictObject({
    action: z.literal("activity"),
    nodeId: key,
    item: activity,
  }),
  z.strictObject({
    action: z.literal("quiz"),
    nodeId: key,
    title,
    previous: key.optional(),
    questions: z.array(question).min(1).max(15),
  }),
  z.strictObject({
    action: z.literal("attempt"),
    quiz: key,
    token: z.uuid(),
    answers: z.array(z.string().trim().max(800)).max(15),
    ratings: z.array(z.enum(["Full", "Partial", "Again", ""])).max(15),
  }),
  z.strictObject({ action: z.literal("void"), ...edit }),
  z.strictObject({
    action: z.literal("review"),
    nodeId: key,
    prompt: line,
    minutes: num(90),
    intervals,
    due: day.optional(),
  }),
  z.strictObject({
    action: z.literal("rate"),
    ...edit,
    outcome: z.enum(ratings),
    due: day.optional(),
    intervals: intervals.optional(),
  }),
  z.strictObject({
    action: z.literal("propose"),
    day,
    budget: num(180),
    memory: key.optional(),
  }),
]);
export type Action = z.infer<typeof actionSchema>;
export const querySchema = z.strictObject({
  view: z.enum(["studio", "summary", "quizzes"]).default("studio"),
});
export function score(qs: Question[], answers: string[], ratings: string[]) {
  if (answers.length !== qs.length || ratings.length !== qs.length) return null;
  const results: string[] = [];
  let total = 0,
    correct = 0,
    incorrect = 0,
    unanswered = 0;
  for (const [i, q] of qs.entries()) {
    const answer = answers[i],
      rating = ratings[i],
      self = manual(q.kind);
    if (!self) total++;
    if (self && answer ? !rating : !!rating) return null;
    if (!answer) {
      unanswered++;
      results.push("Blank");
      continue;
    }
    if (self) {
      results.push("Self · " + rating);
      continue;
    }
    if (
      (q.kind === "choice" && !q.choices.includes(answer)) ||
      (q.kind === "boolean" && !["True", "False"].includes(answer))
    )
      return null;
    if (normalize(answer) === normalize(q.key)) {
      correct++;
      results.push("Correct");
    } else {
      incorrect++;
      results.push("Incorrect");
    }
  }
  return {
    method: "exact-v1 + separate self ratings",
    results,
    total,
    correct,
    incorrect,
    unanswered,
    attempted: qs.length - unanswered,
    percent: correct + incorrect ? (100 * correct) / total : null,
  };
}
export type Mark = NonNullable<ReturnType<typeof score>>;
export function plus(day: string, n: number) {
  return new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10);
}
export function transition(
  r: Review,
  previous: string,
  at: string,
  outcome: Rating,
  intervals = r.intervals,
  override?: string,
) {
  const step = Math.min(
    intervals.length - 1,
    Math.max(
      0,
      outcome === "Again"
        ? 0
        : r.step + (outcome === "Full" ? 1 : outcome === "Partial" ? -1 : 0),
    ),
  );
  const due =
    override ??
    (outcome === "Dismiss"
      ? previous
      : plus(at, outcome === "Missed" ? 1 : intervals[step]));
  return {
    due,
    item: {
      ...r,
      intervals,
      step,
      history: [...r.history, { at, outcome, previous, due, intervals }],
    },
  };
}
