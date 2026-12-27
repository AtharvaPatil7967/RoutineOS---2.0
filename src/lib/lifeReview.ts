import "server-only";
import {
  forecastReport,
  behavioralProfile,
  type Tx,
  type Owner,
} from "./intelligence";
import {
  blankDay,
  compare,
  inPeriod,
  period,
  totals,
  version,
} from "./lifeContract";
import { today } from "./knowledge";
import { shift, study } from "./behavior";
import { hash } from "./labSources";
import { aggregate } from "./lifeEvents";

export async function signals(user: Owner) {
  const profile = behavioralProfile(user, 30)
    .then((r) => r.twin)
    .catch(() => null);
  const prediction = forecastReport(user, "forecast")
    .then((r) => r.history)
    .catch(() => null);
  const [twin, history] = await Promise.all([profile, prediction]);
  const finding = twin?.findings.find((f) =>
    ["difference", "association"].includes(f.category),
  );
  return {
    twin: twin?.state ?? "unavailable",
    finding: finding
      ? {
          id: finding.id,
          statement: finding.statement,
          limitation: finding.limitation,
          start: finding.start,
          end: finding.end,
          n: finding.n,
        }
      : null,
    history,
  };
}
export async function review(
  tx: Tx,
  user: Owner,
  date: string,
  span: "week" | "month",
  extra: Awaited<ReturnType<typeof signals>>,
) {
  const now = today(),
    p = period(date, span),
    prior = period(shift(p.start, -1), span);
  const data = await aggregate(tx, user, { start: prior.start, end: p.end });
  // A late-week approval still needs a full subsequent week for comparison.
  const later = await tx.dailyRoutine.findMany({
    where: {
      userId: user.id,
      date: { gt: p.end, lte: shift(p.end, 7), lt: now },
      status: { not: "PLANNED" },
    },
    select: { date: true, id: true, studyHours: true, studyMinutes: true },
  });
  const followup = later.map((r) => ({
    ...blankDay(r.date),
    study: study(r) === null ? null : Math.round(study(r)! * 60),
  }));
  const events = data.events.filter((x) => inPeriod(x.date, p));
  const targets = await tx.goal.findMany({
    where: { userId: user.id, period: span === "week" ? "WEEKLY" : "MONTHLY" },
    include: { revisions: { orderBy: { effectiveDate: "desc" } } },
    orderBy: { id: "asc" },
  });
  const asOf = now < p.end ? now : p.end;
  const current = totals(data.rows, p),
    previous = totals(data.rows, prior);
  const goals = targets.flatMap((g) => {
    const target =
      g.revisions.find((x) => x.effectiveDate <= asOf)?.targetValue ??
      (!g.revisions.length && g.updatedAt.toISOString().slice(0, 10) <= asOf
        ? g.targetValue
        : null);
    const metric = (
      {
        STUDY_HOURS: "study",
        WORKOUT_MINUTES: "exercise",
        SLEEP_HOURS: "sleep",
        RUN_KM: "distance",
      } as Record<string, string>
    )[g.type];
    const stat = current.stats.find((v) => v.k === metric);
    if (!stat || !target) return [];
    const limit = g.type.endsWith("HOURS") ? target * 60 : target;
    return [
      {
        id: g.id,
        metric,
        amount: stat.sum,
        days: stat.n,
        target: limit,
        reached: stat.sum === null ? null : stat.sum >= limit,
      },
    ];
  });
  const comparison = compare(previous, current, now);
  const predictions =
    extra.history
      ?.filter(
        (x) =>
          inPeriod(x.day, p) &&
          x.h === 1 &&
          x.status === "observed" &&
          x.actual !== null,
      )
      .map((x) => ({
        date: x.day,
        issued: x.issued,
        estimate: x.minutes,
        actual: x.actual!,
        method: x.model,
      })) ?? [];
  const count = (category: string, metric?: string) =>
    events.filter(
      (e) => e.category === category && (!metric || metric === e.metric),
    ).length;
  const values = (metric: string) => events.filter((e) => e.metric === metric);
  const strategies = events
    .filter((e) => e.metric === "applied" && e.at)
    .map((e) => {
      const days = Array.from({ length: 7 }, (_, i) => shift(e.date, i + 1));
      const after = [...data.rows, ...followup].filter(
        (x) => days.includes(x.date) && x.study !== null && x.date < now,
      );
      const before = data.rows.filter(
        (x) =>
          x.date >= shift(e.date, -7) && x.date < e.date && x.study !== null,
      );
      const sum = (a: typeof before) => a.reduce((t, d) => t + d.study!, 0);
      return {
        id: e.ref,
        day: e.date,
        refs: later
          .filter((x) => days.includes(x.date))
          .map((x) => x.id)
          .sort(),
        after: after.length,
        before: before.length,
        change:
          after.length === 7 && before.length === 7
            ? sum(after) - sum(before)
            : null,
      };
    });
  const supported = count("Experiment", "SUPPORTED_DIFFERENCE");
  const findings = [
    {
      label: "Goal progress",
      value: current.goals
        ? current.met +
          " / " +
          current.goals +
          " measured daily targets reached"
        : "No matched daily targets",
    },
    {
      label: "Challenge",
      value: current.paired
        ? current.difference +
          " min recorded minus planned over " +
          current.paired +
          (current.paired === 1 ? " matched study day" : " matched study days")
        : "No paired study dates",
    },
    {
      label: "Learning",
      value:
        count("Learning") +
        " entries · " +
        events.filter(
          (e) => e.category === "Assessment" && e.value !== undefined,
        ).length +
        " scored attempts · " +
        count("Achievement") +
        (count("Achievement") === 1
          ? " milestone confirmation"
          : " milestone confirmations"),
    },
    {
      label: "Decisions",
      value:
        count("Decision", "reviewed") +
        " reviews recorded · " +
        events.filter(
          (e) =>
            e.category === "Decision" &&
            e.metric === "reviewed" &&
            e.description.endsWith("· Met"),
        ).length +
        " originally marked met",
    },
    {
      label: "Experiments",
      value:
        supported +
        " supported differences in tested conditions · " +
        events.filter(
          (e) =>
            e.category === "Experiment" &&
            e.metric &&
            e.metric !== "SUPPORTED_DIFFERENCE",
        ).length +
        " other evaluations",
    },
    {
      label: "Scenarios",
      value: count("Simulation") + " saved simulations · hypothetical only",
    },
    {
      label: "Strategies",
      value:
        values("proposed").length +
        " proposed · " +
        strategies.length +
        " approved and applied · " +
        values("restored").length +
        " restored",
    },
    {
      label: "Active memory feedback",
      value:
        count("Memory", "followed") +
        " reported followed · " +
        count("Memory", "outcome") +
        " recorded outcomes. Requires both permissions.",
    },
    {
      label: "Coverage",
      value:
        current.days -
        current.stats[0].n +
        " dates without a study measurement, including any future dates.",
    },
  ];
  const actions: {
    reason: string;
    evidence: string;
    limit: string;
    action: string;
    href: string;
  }[] = [];
  const { context } = data;
  if (current.difference !== null && current.difference < 0)
    actions.push({
      reason: "Recorded study fell below plan.",
      evidence:
        current.difference +
        " min across " +
        current.paired +
        (current.paired === 1 ? " paired day" : " paired days"),
      limit:
        "Unlogged time can affect this gap. Preview and approve changes in Planner.",
      action: "Review workload",
      href: "/planner?optimize=1",
    });
  if (context.pending)
    actions.push({
      reason: "Decision reviews are due.",
      evidence: context.pending + " due now",
      limit: "A review date alone says nothing about the result.",
      action: "Open journal",
      href: "/journal",
    });
  if (context.due || context.blocked)
    actions.push({
      reason: "Learning items need attention.",
      evidence: context.due + " due · " + context.blocked + " blocked now",
      limit: "Check prerequisites and recall before changing the plan.",
      action: "Open Learning Studio",
      href: "/goals?learning=1",
    });
  if (
    events.some(
      (e) =>
        e.category === "Experiment" &&
        e.metric &&
        e.metric !== "SUPPORTED_DIFFERENCE",
    )
  )
    actions.push({
      reason: "An experiment has limited evidence.",
      evidence: "Evaluated protocol in this period",
      limit: "Check adherence and sample size before trying again.",
      action: "Inspect findings",
      href: "/experiments",
    });
  if (
    current.logged <
    current.days - Math.max(0, (Date.parse(p.end) - Date.parse(now)) / 86400000)
  )
    actions.push({
      reason: "Some dates lack a routine.",
      evidence: current.logged + " logged dates",
      limit: "Only record activities you can verify.",
      action: "Inspect timeline",
      href: "/calendar?life=timeline",
    });
  if (!actions.length)
    actions.push({
      reason: "Explore a different allocation.",
      evidence: current.logged + " routine dates",
      limit: "A simulation cannot establish an outcome.",
      action: "Compare scenarios",
      href: "/simulation",
    });
  const refs = data.events.map((e) => ({
    id: e.id,
    date: e.date,
    category: e.category,
    version: e.version,
  }));
  const twin = extra.finding;
  const report = {
    version,
    span,
    comparison,
    goals,
    findings,
    actions,
    strategies,
    predictions,
    twin,
    state: extra.twin,
    forecastAvailable: extra.history !== null,
    refs,
    context,
  };
  return { ...report, revision: hash([data.revision, report]) };
}
export type Review = Awaited<ReturnType<typeof review>>;
