import "server-only";
import { study, shift, type Period } from "./behavior";
import { account, controls, check, memories, today } from "./knowledge";
import { identity, type Owner, type Tx } from "./intelligence";
import {
  blankDay,
  inPeriod,
  order,
  type Event,
  type Category,
  type Decision,
  type Plan,
} from "./lifeContract";
import { readings, hash } from "./labSources";
import { unpack } from "./optimization";
import { dateAt, type Packet } from "./optimizationContract";
import { ledger } from "./learning";
import { progress } from "./learningProgress";

const minutes = (n: number | null) => (n === null ? null : Math.round(n * 60));
const iso = (d: Date) => d.toISOString();
const stamp = (d: Date) => iso(d).slice(0, 10);
export async function aggregate(tx: Tx, user: Owner, p: Period) {
  const a = account(user),
    { userId, source } = a,
    owner = identity(user).owner;
  const date = { gte: p.start, lte: p.end },
    where = { userId, date };
  const range = { gte: new Date(p.start), lt: new Date(shift(p.end, 1)) };
  const [
    logs,
    plans,
    habits,
    sessions,
    goals,
    life,
    trials,
    proposals,
    scenarios,
    l,
    c,
  ] = await Promise.all([
    tx.dailyRoutine.findMany({
      where,
      select: {
        id: true,
        date: true,
        createdAt: true,
        updatedAt: true,
        status: true,
        studyHours: true,
        studyMinutes: true,
        totalSleepHours: true,
        runDistanceKm: true,
        workoutDurationMinutes: true,
      },
    }),
    tx.dailyPlan.findMany({
      where,
      include: {
        original: { select: { payload: true, userId: true, date: true } },
      },
    }),
    tx.habitCheck.findMany({
      where: { date, habit: { userId } },
      include: { habit: { select: { name: true } } },
      take: 10001,
    }),
    tx.focusSession.findMany({
      where: { ...where, mode: "focus" },
      select: {
        id: true,
        date: true,
        createdAt: true,
        minutes: true,
        state: true,
      },
      take: 5001,
    }),
    tx.goal.findMany({
      where: { userId },
      include: { revisions: { orderBy: { effectiveDate: "desc" } } },
    }),
    tx.lifeRecord.findMany({
      where: { ...a, kind: { in: ["decision", "milestone"] } },
      take: 501,
    }),
    tx.personalExperiment.findMany({ where: a, take: 41 }),
    tx.planProposal.findMany({
      where: {
        ...a,
        OR: [
          { createdAt: { gte: new Date(shift(p.start, -37)), lt: range.lt } },
          { decidedAt: range },
        ],
      },
      take: 301,
    }),
    tx.simulationScenario.findMany({
      where: { ...a, createdAt: range },
      select: { id: true, createdAt: true, stale: true },
    }),
    ledger(tx, a),
    controls(tx, a),
  ]);
  check(
    habits.length <= 10000 &&
      sessions.length <= 5000 &&
      life.length <= 500 &&
      trials.length <= 40 &&
      proposals.length <= 300,
    "History limit reached. Choose a smaller period.",
    413,
  );
  const days = new Map<string, ReturnType<typeof blankDay>>();
  function day(d: string) {
    if (!days.has(d)) days.set(d, blankDay(d));
    return days.get(d)!;
  }
  const list: Event[] = [];
  const nodes = l.network.nodes,
    edges = l.network.edges;
  const paths = new Map<string, string[]>();
  for (const e of edges)
    if (["PART_OF", "CONTRIBUTES_TO"].includes(e.relation))
      paths.set(e.fromId, [...(paths.get(e.fromId) ?? []), e.toId]);
  function links(ids: string[]) {
    const seen = new Set(ids);
    for (const k of seen) for (const x of paths.get(k) ?? []) seen.add(x);
    return [...seen].sort();
  }
  const refs = (origin: string, ref: string) =>
    nodes.filter((x) => x.origin === origin && x.ref === ref).map((x) => x.id);
  function add(
    category: Category,
    entity: string,
    ref: string,
    date: string,
    description: string,
    opt: Partial<
      Pick<
        Event,
        | "duration"
        | "status"
        | "links"
        | "created"
        | "version"
        | "at"
        | "metric"
        | "value"
        | "evidence"
      >
    > = {},
    suffix = "",
  ) {
    if (!inPeriod(date, p)) return;
    const id = [entity, ref, date, category, suffix].join("/");
    list.push({
      id,
      owner,
      source,
      category,
      entity,
      ref,
      date,
      description,
      status: "Observed",
      at: null,
      created: null,
      version: "1",
      duration: null,
      evidence: [entity + "/" + ref],
      ...opt,
      links: links(opt.links ?? []),
    });
  }
  for (const r of logs) {
    const meta = { created: iso(r.createdAt), version: iso(r.updatedAt) };
    if (r.status === "PLANNED") {
      add("Routine", "DailyRoutine", r.id, r.date, "Planned routine", {
        ...meta,
        status: "Planned",
      });
      continue;
    }
    const d = day(r.date);
    d.logged = true;
    add(
      "Routine",
      "DailyRoutine",
      r.id,
      r.date,
      r.status.replaceAll("_", " "),
      { ...meta, status: "Recorded" },
    );
    d.study = minutes(study(r));
    d.exercise = r.workoutDurationMinutes;
    d.sleep = minutes(r.totalSleepHours);
    d.distance = r.runDistanceKm;
    for (const k of ["study", "exercise", "sleep", "distance"] as const)
      if (d[k] !== null)
        add(
          "Activity",
          "DailyRoutine",
          r.id,
          r.date,
          k === "distance" ? "Run · " + d[k] + " km" : k,
          {
            ...meta,
            duration: k === "distance" ? null : d[k],
            metric: k,
            value: d[k]!,
          },
          k,
        );
    for (const g of goals.filter((x) => x.period === "DAILY")) {
      const reading = (
        {
          STUDY_HOURS: d.study,
          WORKOUT_MINUTES: d.exercise,
          SLEEP_HOURS: d.sleep,
          RUN_KM: d.distance,
        } as Record<string, number | null>
      )[g.type];
      const target =
        g.revisions.find((x) => x.effectiveDate <= r.date)?.targetValue ??
        (!g.revisions.length && stamp(g.updatedAt) <= r.date
          ? g.targetValue
          : null);
      if (target == null || target <= 0 || reading == null) continue;
      const limit = g.type.endsWith("HOURS") ? target * 60 : target;
      d.goals++;
      d.goalMet += Number(reading >= limit);
      add(
        "Goal",
        "Goal",
        g.id,
        r.date,
        g.type.replaceAll("_", " ") +
          " · " +
          reading +
          " / " +
          limit +
          (g.type === "RUN_KM" ? " km" : " min") +
          (reading >= limit ? " · reached" : ""),
        {
          links: refs("goal", g.id),
          version: iso(g.updatedAt),
          evidence: ["Goal/" + g.id, "DailyRoutine/" + r.id],
          value: limit,
          metric: "target",
        },
        "target",
      );
    }
  }
  for (const g of goals)
    add(
      "Goal",
      "Goal",
      g.id,
      stamp(g.createdAt),
      g.period + " · " + g.type.replaceAll("_", " ") + " goal created",
      {
        status: "Recorded",
        links: refs("goal", g.id),
        at: iso(g.createdAt),
        created: iso(g.createdAt),
        version: iso(g.updatedAt),
      },
      "created",
    );
  const tags = new Map<string, { id: string; done: boolean }[]>();
  for (const r of plans) {
    const d = day(r.date),
      o = r.original;
    d.planned = {
      study: minutes(r.plannedStudyHours),
      exercise: r.plannedWorkoutMinutes,
      sleep: minutes(r.plannedSleepHours),
      distance: r.plannedRunKm,
    };
    if (o && o.userId === userId && o.date === r.date) {
      const v = o.payload as Plan;
      d.original = { ...v, study: minutes(v.study), sleep: minutes(v.sleep) };
    }
    try {
      const { blocks, checked, meta } = unpack(r);
      d.blocks = blocks.map((b, i) => ({ ...b, done: checked[i] }));
      if (meta)
        tags.set(
          r.date,
          meta.tags.map((x, i) => ({ id: x.id, done: checked[i] })),
        );
    } catch {
      d.limit.push(
        "Stored task list is unreadable. Only numeric plan targets are shown.",
      );
    }
    add(
      "Plan",
      "DailyPlan",
      r.id,
      r.date,
      "Latest plan · " + d.blocks.length + " blocks",
      {
        created: iso(r.createdAt),
        version: iso(r.updatedAt),
        status: "Planned",
        duration: d.planned.study,
        links: refs("task", r.id),
        metric: "planned study",
      },
    );
  }
  for (const x of habits) {
    const d = day(x.date);
    if (["done", "missed"].includes(x.state)) {
      d.habits++;
      d.done += Number(x.state === "done");
    }
    add(
      "Habit",
      "HabitCheck",
      x.habitId,
      x.date,
      x.habit.name + " · " + x.state,
      {
        version: x.state,
        status: "Recorded",
        evidence: ["HabitCheck/" + x.habitId + "/" + x.date],
      },
    );
  }
  for (const x of sessions) {
    const d = day(x.date),
      completed = x.state === "complete";
    if (completed) d.focus = (d.focus ?? 0) + x.minutes;
    add("Focus", "FocusSession", x.id, x.date, "Timer started · " + x.state, {
      at: stamp(x.createdAt) === x.date ? iso(x.createdAt) : null,
      created: iso(x.createdAt),
      duration: completed ? x.minutes : null,
      version: x.state,
      status: "Recorded",
    });
  }
  const titles = new Map(nodes.map((n) => [n.id, n.label]));
  for (const x of l.activities)
    if (x.state === "current") {
      add(
        x.item.evidence === "Milestone confirmation"
          ? "Achievement"
          : "Learning",
        "LearningRecord",
        x.id,
        x.date,
        x.item.category +
          " · " +
          titles.get(x.nodeId) +
          " · " +
          x.item.evidence,
        {
          links: [x.nodeId, ...(x.item.task ? [x.item.task] : [])],
          duration: x.item.minutes,
          created: x.createdAt,
          version: String(x.version),
          evidence: [
            "LearningRecord/" + x.id,
            ...(x.ref ? [x.item.origin + "/" + x.ref] : []),
          ],
        },
      );
    }
  for (const x of l.attempts)
    if (x.state === "current")
      add(
        "Assessment",
        "LearningRecord",
        x.id,
        x.date,
        titles.get(x.nodeId) +
          " · " +
          (x.item.percent === null
            ? "No objective score"
            : x.item.correct + " / " + x.item.total + " correct"),
        {
          at: x.createdAt,
          created: x.createdAt,
          links: [x.nodeId],
          version: String(x.version),
          value: x.item.percent ?? undefined,
          evidence: ["LearningRecord/" + x.id, "Quiz/" + x.ref],
        },
      );
  for (const x of l.reviews)
    x.item.history.forEach((h, i) =>
      add(
        "Learning",
        "LearningRecord",
        x.id,
        h.at,
        "Review · " + h.outcome,
        {
          links: [x.nodeId],
          created: x.createdAt,
          version: String(x.version),
          status: "Recorded",
        },
        "review" + i,
      ),
    );
  for (const x of life) {
    const opt = {
      created: iso(x.createdAt),
      version: String(x.version),
      status: "Recorded" as const,
    };
    if (x.kind === "milestone") {
      const m = x.payload as {
        title: string;
        description: string;
        link?: string;
      };
      add(
        "Milestone",
        "LifeRecord",
        x.id,
        x.date,
        m.title + " · " + m.description,
        { ...opt, links: m.link ? [m.link] : [] },
      );
      continue;
    }
    const d = x.payload as unknown as Decision;
    if (x.state === "DRAFT") continue;
    for (const [i, v] of [...d.history, d].entries()) {
      const linked = v.draft.links.filter((id) => titles.has(id));
      add(
        "Decision",
        "LifeRecord",
        x.id,
        v.draft.date,
        i ? "Decision revision" : "Decision recorded",
        { ...opt, links: linked },
        "choice" + i,
      );
      if (v.outcome)
        add(
          "Decision",
          "LifeRecord",
          x.id,
          v.outcome.at.slice(0, 10),
          "Review recorded · " + v.outcome.status,
          { ...opt, at: v.outcome.at, links: linked, metric: "reviewed" },
          "review" + i,
        );
    }
    if (x.state === "CANCELLED")
      add(
        "Decision",
        "LifeRecord",
        x.id,
        stamp(x.updatedAt),
        "Decision cancelled",
        { ...opt, at: iso(x.updatedAt) },
        "cancel",
      );
  }
  for (const x of scenarios)
    add(
      "Simulation",
      "SimulationScenario",
      x.id,
      stamp(x.createdAt),
      x.stale ? "Saved scenario · stale" : "Scenario saved",
      {
        at: iso(x.createdAt),
        created: iso(x.createdAt),
        status: "Hypothetical",
        version: String(x.stale),
      },
    );
  for (const x of trials) {
    const opt = {
      created: iso(x.createdAt),
      version: String(x.version),
      status: "Recorded" as const,
    };
    add(
      "Experiment",
      "PersonalExperiment",
      x.id,
      stamp(x.createdAt),
      "Experiment created · current state " + x.state,
      { ...opt, at: iso(x.createdAt) },
      "created",
    );
    if (x.approvedAt)
      add(
        "Experiment",
        "PersonalExperiment",
        x.id,
        stamp(x.approvedAt),
        "Protocol approved",
        { ...opt, at: iso(x.approvedAt) },
        "approved",
      );
    if (x.report) {
      const result = (await readings(tx, x)).report;
      if (result)
        add(
          "Experiment",
          "PersonalExperiment",
          x.id,
          result.asOf.slice(0, 10),
          "Evaluated · " + result.status.replaceAll("_", " "),
          { ...opt, at: result.asOf, metric: result.status },
          "result",
        );
    }
  }
  for (const x of proposals) {
    const { input, report } = x.payload as unknown as Packet;
    const s = input.settings;
    const recovery = s.event,
      category = recovery ? "Recovery" : "Optimization";
    const choice = (x.decision as { strategy?: string } | null)?.strategy;
    const candidate = report.candidates.find((y) => y.strategy === choice);
    const opt = { created: iso(x.createdAt), version: x.status };
    const reason = recovery
      ? recovery.origin + " " + recovery.kind + " · "
      : "";
    add(
      category,
      "PlanProposal",
      x.id,
      stamp(x.createdAt),
      reason + "Proposal generated",
      {
        ...opt,
        at: iso(x.createdAt),
        status: "Recommendation",
        metric: "proposed",
      },
      "proposed",
    );
    if (x.decidedAt)
      add(
        category,
        "PlanProposal",
        x.id,
        stamp(x.decidedAt),
        reason + "Proposal " + x.status + (choice ? " · " + choice : ""),
        { ...opt, at: iso(x.decidedAt), status: "Recorded", metric: x.status },
        "decision",
      );
    for (let i = 0; i < s.length; i++) {
      const key = dateAt(s, i);
      if (!inPeriod(key, p)) continue;
      const assigned = candidate?.rows.filter((r) => r.day === i) ?? [];
      const matched =
        x.status === "applied"
          ? (tags
              .get(key)
              ?.filter((t) => assigned.some((z) => z.id === t.id)) ?? [])
          : [];
      if (x.status === "applied" && candidate)
        for (const task of s.tasks)
          if (
            (task.original ?? 0) === i &&
            candidate.deferred.includes(task.id)
          )
            day(key).deferred.push(task.label);
      add(
        category,
        "PlanProposal",
        x.id,
        key,
        reason +
          "Plan window · " +
          x.status +
          (matched.length
            ? " · " +
              matched.filter((t) => t.done).length +
              " / " +
              matched.length +
              " matched blocks checked"
            : ""),
        { ...opt, status: "Planned", metric: "window" },
        "window",
      );
    }
  }
  const memory = c.collection && c.use ? await memories(tx, a) : [];
  for (const m of memory.filter((m) => m.status === "ACTIVE"))
    m.data?.events.forEach((x, i) => {
      if (["activate", "followed", "not followed", "outcome"].includes(x.event))
        add(
          "Memory",
          "KnowledgeNode",
          m.id,
          x.at.slice(0, 10),
          "Strategy feedback · " + x.event,
          {
            version: String(m.version),
            at: x.at,
            created: m.createdAt,
            status: "Recorded",
            metric: x.event,
            value: x.minutes,
          },
          "feedback" + i,
        );
    });
  const events = order(list),
    rows = [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  const stats = progress(l, today());
  const context = {
    due: l.reviews.filter((x) => x.state === "current" && x.date <= today())
      .length,
    blocked: stats.rows.filter((r) => r.blocked.length).length,
    demonstrated: stats.summary.demonstrated,
    pending: life.filter(
      (r) =>
        r.kind === "decision" &&
        ["DECIDED", "REVISED"].includes(r.state) &&
        (r.payload as unknown as Decision).draft.review <= today(),
    ).length,
  };
  const revision = hash({
    rows,
    events: events.map((e) => ({ ...e, owner: null })),
    context,
    permission: c.version,
  });
  return {
    events,
    rows,
    context,
    revision,
    filters: nodes
      .filter((n) => ["Goal", "Project"].includes(n.kind))
      .map(({ id, kind, label }) => ({ id, kind, label })),
  };
}
