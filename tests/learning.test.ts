import { test } from "node:test";
import assert from "node:assert/strict";
import {
  question,
  score,
  transition,
  rules,
  activity,
  intervals,
  templates,
  type Review,
} from "../src/lib/learningContract";
import {
  learningGaps,
  prioritize,
  progress,
  retention,
  type Ledger,
  type Entry,
} from "../src/lib/learningProgress";
import { compatible, type RecordView } from "../src/lib/memoryContract";
import { draft, protocol, validEntry } from "../src/lib/labContract";
const day = "2026-02-27";
const q = question.parse({
  kind: "exact",
  prompt: "What does a join combine?",
  key: "Table rows",
});
const exact = (s: string) => score([q], [s], [""])!;
const make = <T>(item: T): Entry<T> => ({
  item,
  nodeId: "o",
  id: "a",
  state: "current",
  version: 1,
  date: day,
  createdAt: day,
  updatedAt: day,
  ref: "quiz",
});
const quiz = {
  ...make({ title: "Test", revision: 1, questions: [q] }),
  id: "quiz",
};
const review: Review = {
  prompt: "What is a join?",
  minutes: 5,
  intervals: [1, 3, 7],
  step: 0,
  history: [],
};
const fixture = (n = 1): Ledger => {
  const l: Ledger = {
    rules: {},
    activities: [],
    attempts: [],
    reviews: [],
    quizzes: [],
    network: { edges: [], nodes: [], truncated: false },
  };
  for (let i = 0; i < n; i++) {
    const id = i ? "o" + i : "o";
    l.rules[id] = rules.parse({ criterion: "test" });
    l.network.nodes.push({ id, label: id, kind: "Objective" } as RecordView);
  }
  return l;
};
test("empty roadmap has counts without fabricated scores", () => {
  assert.deepEqual(progress(fixture(0), day).summary, {
    total: 0,
    active: 0,
    demonstrated: 0,
    outstanding: 0,
    assessments: 0,
  });
});
test("templates are eight distinct editable suggestions", () => {
  assert.equal(new Set(templates.map((x) => x[0])).size, 8);
  assert.ok(templates.every((x) => x.length === 4));
});
test("lecture participation is never sufficient practical evidence", () => {
  const l = fixture();
  const item = activity.parse({
    category: "Lecture",
    minutes: 125,
    date: day,
    completed: true,
    evidence: "Participation",
    note: "",
  });
  l.activities.push(make(item));
  assert.equal(
    activity.safeParse({ ...item, evidence: "Project artifact", note: "file" })
      .success,
    false,
  );
  for (const criterion of ["test", "practical", "milestone"]) {
    l.rules.o = rules.parse({ criterion });
    const out = progress(l, day);
    assert.equal(out.summary.demonstrated, 0);
    assert.equal(out.summary.active, 1);
    assert.ok(out.rows[0].gaps.some((g) => g.includes("120+")));
  }
});
test("objective and manual answers remain separate", () => {
  const qs = [
    q,
    question.parse({
      kind: "choice",
      prompt: "Option",
      choices: ["one", "two"],
      key: "one",
    }),
    question.parse({ kind: "boolean", prompt: "True?", key: "True" }),
    ...["open", "recall"].map((kind) =>
      question.parse({
        kind,
        prompt: "Describe your solution",
        key: "Trace steps",
      }),
    ),
  ];
  const mark = score(
    qs,
    [" TABLE   rows ", "two", "True", "claim", "claim"],
    ["", "", "", "Full", "Partial"],
  )!;
  assert.deepEqual(
    [mark.total, mark.correct, mark.incorrect, mark.attempted, mark.percent],
    [3, 2, 1, 5, 200 / 3],
  );
  assert.equal(score(qs.slice(3), ["a", "b"], ["Full", "Full"])!.percent, null);
  assert.equal(score(qs.slice(3), ["a", "b"], ["Full", ""]), null);
  assert.equal(question.safeParse({ ...qs[1], key: "three" }).success, false);
});
test("blanks and absent results are distinct from incorrect responses", () => {
  assert.equal(exact("").percent, null);
  assert.equal(exact("").unanswered, 1);
  assert.equal(exact("other").percent, 0);
  assert.equal(score([q, q], ["table rows", ""], ["", ""])!.percent, 50);
});
test("comparison uses only live attempts on the same version", () => {
  const a = make(exact("wrong")),
    b = { ...make(exact("table rows")), date: "2026-03-03" };
  assert.deepEqual(
    retention(quiz, [a, b, { ...a, state: "void" }, { ...a, ref: "other" }]),
    { id: "quiz", count: 2, first: 0, later: 100, elapsed: 4, spread: 100 },
  );
  assert.equal(retention(quiz, [a]).later, null);
});
test("consecutive pass criterion, revision replacement and withdrawals", () => {
  const l = fixture();
  l.rules.o.minimum = 2;
  l.quizzes.push(quiz);
  l.attempts.push(make(exact("table rows")), make(exact("table rows")));
  assert.equal(progress(l, day).summary.demonstrated, 1);
  l.attempts[0].state = "void";
  assert.equal(progress(l, day).summary.demonstrated, 0);
  l.attempts[0].state = "current";
  l.quizzes = [{ ...quiz, state: "archived" }];
  assert.equal(progress(l, day).summary.demonstrated, 0);
});
test("repeated errors require the same question and version", () => {
  const l = fixture(),
    a = make(exact("x"));
  l.attempts.push(a, { ...a, ref: "other" });
  assert.equal(progress(l, day).rows[0].gaps.length, 1);
  l.attempts.push(a);
  assert.equal(progress(l, day).rows[0].gaps.length, 2);
});
test("review steps adapt, saturate, override and preserve prior ratings", () => {
  const a = transition(review, day, day, "Full");
  assert.equal(a.due, "2026-03-02");
  const b = transition(a.item, a.due, a.due, "Full");
  assert.equal(b.due, "2026-03-09");
  assert.equal(transition(b.item, b.due, b.due, "Full").due, "2026-03-16");
  assert.equal(transition(b.item, b.due, b.due, "Partial").due, "2026-03-12");
  assert.equal(transition(b.item, b.due, b.due, "Again").due, "2026-03-10");
  assert.equal(transition(b.item, b.due, b.due, "Missed").item.step, 2);
  assert.equal(
    transition(b.item, b.due, b.due, "Reschedule", [2], "2026-04-05").due,
    "2026-04-05",
  );
  assert.equal(b.item.history.length, 2);
  assert.equal(intervals.safeParse([3, 1]).success, false);
});
test("blocked work stays out of the budget and semantic links remain neutral", () => {
  const l = fixture(3);
  l.network.edges.push(
    { id: "e", fromId: "o1", toId: "o", relation: "REQUIRES", proof: "user" },
    {
      id: "f",
      fromId: "o2",
      toId: "o1",
      relation: "RELATED_TO",
      proof: "user",
    },
  );
  l.reviews.push({ ...make(review), nodeId: "o2", date: "2026-02-20" });
  const { candidates, rows } = progress(l, day);
  assert.equal(candidates.length, 2);
  assert.deepEqual(rows[1].blocked, ["o"]);
  assert.equal(prioritize(candidates, 25)[0].nodeId, "o2");
  assert.equal(prioritize(candidates, 4).length, 0);
  assert.ok(compatible("Assessment", "Objective", "PART_OF"));
  assert.ok(!compatible("Resource", "Objective", "REQUIRES"));
});
test("assessment experiments reject manual overrides and unrelated outcomes", () => {
  const p = { ...draft(0, day), quiz: "abc" };
  assert.ok(!protocol.safeParse(p).success);
  const linked = protocol.parse({ ...p, primary: "fraction" });
  assert.ok(
    !validEntry(linked, {
      followed: "A",
      note: "",
      amount: 1,
      total: 2,
      missed: false,
      deviation: false,
    }),
  );
});
test("synthetic computation benchmark", () => {
  const l = fixture(200);
  for (const row of l.network.nodes)
    for (let i = 0; i < 5; i++)
      l.attempts.push({ ...make(exact("wrong")), nodeId: row.id });
  const c = progress(l, day).candidates;
  assert.equal(c.length, 200);
  const time = (fn: () => unknown, n = 1000) => {
    const t = performance.now();
    for (let i = 0; i < n; i++) fn();
    return +((performance.now() - t) / n).toFixed(5);
  };
  console.log(
    "Studio milliseconds",
    JSON.stringify({
      progress: time(() => progress(l, day), 20),
      score: time(() => exact("table rows")),
      review: time(() => transition(review, day, day, "Full")),
      priority: time(() => prioritize(c, 150)),
      gaps: time(() =>
        learningGaps({
          id: "o",
          rule: l.rules.o,
          attempts: l.attempts.slice(0, 5),
          day,
          due: [],
          demonstrated: false,
          minutes: 0,
          practical: false,
        }),
      ),
      heapMiB: +(process.memoryUsage().heapUsed / 1048576).toFixed(1),
    }),
  );
});
