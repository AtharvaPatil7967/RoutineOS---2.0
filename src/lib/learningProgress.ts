import type { Rules, Activity, Review, Prompt, Mark } from "./learningContract";
import type { Network } from "./memoryContract";
export type Entry<T> = {
  id: string;
  nodeId: string;
  date: string;
  version: number;
  state: string;
  ref: string | null;
  createdAt: string;
  updatedAt: string;
  item: T;
};
export type Quiz = Entry<{
  title: string;
  revision: number;
  questions: Prompt[];
}>;
export type Ledger = {
  rules: Record<string, Rules>;
  network: Network;
  activities: Entry<Activity>[];
  attempts: Entry<Mark>[];
  reviews: Entry<Review>[];
  quizzes: Quiz[];
};
const current = (v: { state: string }) => v.state === "current";
export function retention(quiz: Quiz, attempts: Entry<Mark>[]) {
  const series = attempts.filter(
    (a) => current(a) && a.ref === quiz.id && a.item.percent !== null,
  );
  const scores = series.map((a) => a.item.percent!);
  return {
    id: quiz.id,
    count: scores.length,
    first: scores[0] ?? null,
    later: scores.length > 1 ? scores.at(-1)! : null,
    elapsed:
      scores.length > 1
        ? (Date.parse(series.at(-1)!.date) - Date.parse(series[0].date)) /
          86400000
        : null,
    spread:
      scores.length > 1 ? Math.max(...scores) - Math.min(...scores) : null,
  };
}
export type Candidate = {
  id: string;
  nodeId: string;
  label: string;
  minutes: number;
  due: string;
  deadline: string;
  priority: number;
  errors: number;
  reason: string;
};
export function prioritize(items: Candidate[], budget: number) {
  const sorted = [...items].sort(
    (a, b) =>
      a.due.localeCompare(b.due) ||
      b.priority - a.priority ||
      a.deadline.localeCompare(b.deadline) ||
      b.errors - a.errors ||
      a.id.localeCompare(b.id),
  );
  const selected: Candidate[] = [];
  for (const x of sorted)
    if (selected.length < 6 && budget >= x.minutes) {
      selected.push(x);
      budget -= x.minutes;
    }
  return selected;
}
export function progress(l: Ledger, day: string) {
  const { edges, nodes } = l.network;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const parents = new Map<string, string[]>(),
    requirements = new Map<string, string[]>();
  for (const e of edges) {
    const m =
      e.relation === "PART_OF"
        ? parents
        : ["DEPENDS_ON", "REQUIRES"].includes(e.relation)
          ? requirements
          : null;
    if (m) m.set(e.fromId, [...(m.get(e.fromId) ?? []), e.toId]);
  }
  function ancestors(id: string) {
    const found = new Set([id]);
    for (const k of found) for (const p of parents.get(k) ?? []) found.add(p);
    return [...found];
  }
  const tasks = nodes
    .filter((n) => n.kind === "Task")
    .map((n) => ({ ...n, path: ancestors(n.id) }));
  const rows = Object.entries(l.rules).map(([id, rule]) => {
    const active = (a: Entry<unknown>) => a.nodeId === id && current(a);
    const activities = l.activities.filter(active).map((x) => x.item);
    const minutes = activities.reduce((t, a) => t + a.minutes, 0);
    const attempts = l.attempts
      .filter(active)
      .filter((a) => a.item.percent !== null);
    const quizzes = l.quizzes.filter((q) => q.nodeId === id);
    const practical = activities.some((a) =>
      ["Practical task", "Project artifact"].includes(a.evidence),
    );
    const confirmed = activities.some(
      (a) => a.evidence === "Milestone confirmation",
    );
    const tests = quizzes.filter(current).some((q) => {
      const recent = attempts
        .filter((a) => a.ref === q.id)
        .slice(-rule.minimum);
      return (
        recent.length === rule.minimum &&
        recent.every((x) => x.item.percent! >= rule.threshold)
      );
    });
    const demonstrated =
      rule.criterion === "test"
        ? tests
        : rule.criterion === "practical"
          ? practical
          : confirmed;
    const reviews = l.reviews.filter(active),
      due = reviews.filter((r) => r.date <= day);
    const recalls = l.reviews
      .filter((r) => r.nodeId === id)
      .flatMap((r) => r.item.history)
      .filter((x) => ["Full", "Partial", "Again"].includes(x.outcome))
      .sort((a, b) => a.at.localeCompare(b.at));
    const state = due.length
      ? "Review due"
      : demonstrated
        ? "Objective demonstrated"
        : attempts.length
          ? "Assessment evidence available"
          : practical
            ? "Practice completed"
            : activities.length
              ? "Learning activity recorded"
              : "Not started";
    const path = ancestors(id);
    return {
      id,
      label: byId.get(id)!.label,
      rule,
      path,
      minutes,
      demonstrated,
      state,
      activities: activities.length,
      assessed: attempts.length,
      recalls: recalls.length,
      lastRecall: recalls.at(-1)?.outcome,
      errors: attempts.reduce((n, a) => n + a.item.incorrect, 0),
      tasks: tasks.filter((t) => t.path.includes(id)).map((t) => t.id),
      blocked: [] as string[],
      gaps: learningGaps({
        id,
        attempts,
        day,
        minutes,
        rule,
        demonstrated,
        due,
        practical,
      }),
    };
  });
  const candidates: Candidate[] = [];
  for (const row of rows) {
    const required = new Set(
      row.path.flatMap((k) => requirements.get(k) ?? []),
    );
    for (const k of required) {
      const n = byId.get(k);
      if (!n || n.kind === "Resource") continue;
      const children = rows.filter((x) => x.path.includes(k));
      if (!children.length || children.some((x) => !x.demonstrated))
        row.blocked.push(n.label);
      for (const x of children)
        for (const ancestor of x.path)
          for (const dep of requirements.get(ancestor) ?? []) required.add(dep);
    }
    if (row.blocked.length) {
      row.gaps.unshift("Check prerequisites · " + row.blocked.join(", "));
      continue;
    }
    const { priority, deadline, minutes } = row.rule;
    const base = {
      priority,
      deadline: deadline ?? "9999-12-31",
      nodeId: row.id,
      errors: row.errors,
    };
    const milestone = row.path
      .map((k) => byId.get(k))
      .find((x) => x?.kind === "Milestone");
    const linked = row.tasks.map((k) => byId.get(k)!).filter(Boolean);
    const reason =
      (milestone ? milestone.label + " · " : "") +
      (linked.length ? "Task · " + linked[0].label + " · " : "") +
      "Priority " +
      priority +
      (deadline ? " · by " + deadline : "") +
      " · " +
      row.errors +
      " incorrect";
    const reviews = l.reviews.filter(
      (r) => current(r) && r.nodeId === row.id && r.date <= day,
    );
    for (const r of reviews)
      candidates.push({
        ...base,
        id: r.id,
        label: "Review · " + row.label,
        due: r.date,
        minutes: r.item.minutes,
        reason: "Due " + r.date + " · " + reason,
      });
    if (
      !row.demonstrated &&
      !reviews.length &&
      !linked.some(
        (t) => t.origin === "task" && t.label.startsWith(day + " · "),
      )
    )
      candidates.push({
        ...base,
        id: row.id,
        label: row.label,
        minutes,
        due: "9999-12-31",
        reason,
      });
  }
  const groups = nodes
    .filter((n) => ["Goal", "Skill", "Milestone", "Project"].includes(n.kind))
    .map((n) => ({
      id: n.id,
      kind: n.kind,
      label: n.label,
      ...totals(rows.filter((x) => x.path.includes(n.id))),
      needsTask: n.kind === "Goal" && !tasks.some((t) => t.path.includes(n.id)),
    }));
  return {
    rows,
    groups,
    candidates,
    summary: totals(rows),
    trends: l.quizzes.map((q) => retention(q, l.attempts)),
  };
}
export function learningGaps(x: {
  id: string;
  attempts: Entry<Mark>[];
  day: string;
  minutes: number;
  rule: Rules;
  demonstrated: boolean;
  due: Entry<Review>[];
  practical: boolean;
}) {
  const gaps: string[] = [],
    misses = new Map<string, number>();
  if (!x.demonstrated) gaps.push("Completion evidence still needed.");
  if (x.rule.criterion === "practical" && !x.practical)
    gaps.push("Attach a completed task or project artifact.");
  if (x.minutes >= 120 && !x.attempts.length)
    gaps.push(
      "120+ minutes logged without an objective score. Try a short assessment.",
    );
  if (x.due.some((r) => r.date < x.day))
    gaps.push("Review date passed. Choose a convenient time.");
  for (const a of x.attempts)
    a.item.results.forEach((result, i) => {
      if (result !== "Incorrect") return;
      const key = a.ref + ":" + i;
      misses.set(key, (misses.get(key) ?? 0) + 1);
      if (misses.get(key) === 2)
        gaps.push(
          "Revisit question " +
            (i + 1) +
            " on version " +
            a.ref?.slice(-6) +
            " · two incorrect responses.",
        );
    });
  return gaps;
}
function totals(
  rows: { activities: number; demonstrated: boolean; assessed: number }[],
) {
  const demonstrated = rows.filter((x) => x.demonstrated).length;
  return {
    total: rows.length,
    active: rows.filter((x) => x.activities).length,
    demonstrated,
    outstanding: rows.length - demonstrated,
    assessments: rows.reduce((s, x) => s + x.assessed, 0),
  };
}
export type Session = {
  date: string;
  ref: string;
  origin: "DailyRoutine" | "FocusSession";
  minutes: number;
};
// Render observations from the same authoritative rows. Corrections therefore
// remove the derived evidence without copying personal notes into another store.
export function observations(l: Ledger, source: string) {
  type Fact = {
    id: string;
    source: string;
    nodeId: string;
    date: string;
    category: string;
    method: string;
    result: string;
    verification: string;
    limitation: string;
    reference: string | null;
  };
  const facts: Fact[] = [];
  for (const a of l.activities.filter(current)) {
    const { id, nodeId, date, item } = a;
    facts.push({
      id,
      source,
      nodeId,
      date,
      category: item.evidence,
      method: item.origin,
      result: item.note || (item.completed ? "Completed" : "In progress"),
      verification: "User reported",
      reference: a.ref ?? item.task ?? null,
      limitation: "No independent check of understanding or artifact quality.",
    });
  }
  for (const a of l.attempts.filter(current)) {
    const { id, nodeId, date, item, ref: reference } = a;
    if (item.total)
      facts.push({
        id,
        source,
        nodeId,
        date,
        reference,
        category: "Assessment",
        method: "exact-v1",
        verification: item.percent === null ? "Unscored" : "Key checked",
        result:
          item.percent === null ? "Missing" : item.correct + " / " + item.total,
        limitation: "User-authored questions. Difficulty is uncontrolled.",
      });
    item.results.forEach((x, i) => {
      if (x.startsWith("Self"))
        facts.push({
          id: id + "-" + i,
          source,
          nodeId,
          date,
          reference,
          category: "Manual response",
          method: "Self-evaluation",
          verification: "User reported",
          result: "Question " + (i + 1) + " · " + x,
          limitation: "No semantic grading.",
        });
    });
  }
  for (const a of l.reviews)
    a.item.history.forEach((h, i) => {
      if (["Full", "Partial", "Again"].includes(h.outcome))
        facts.push({
          id: a.id + "-" + i,
          nodeId: a.nodeId,
          date: h.at,
          source,
          reference: a.id,
          category: "Revision performance",
          method: "Recall rating",
          verification: "User reported",
          result: h.outcome,
          limitation: "No calibrated retention estimate.",
        });
    });
  return facts.sort((a, b) => b.date.localeCompare(a.date));
}
export type Studio = Ledger &
  ReturnType<typeof progress> & {
    source: string;
    observations: ReturnType<typeof observations>;
    collection: boolean;
    contract: "10.0";
    day: string;
    sessions: Session[];
    preferences: { id: string; label: string }[];
  };
