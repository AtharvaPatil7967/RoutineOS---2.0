import db from "../db";
import { scope, type Owner, forecastReport } from "../intelligence";
import { listLab } from "../lab";
import { readLife } from "../life";
import { readLearning } from "../learning";
import { optimize } from "../optimization";
import { account, controls, memories } from "../knowledge";
import { inspectDay } from "./tools";
import {
  defaults,
  eligible,
  intervention,
  state,
  type State,
  type Prompt,
  type Category,
} from "./preferences";

async function evaluate(user: Owner, c: Category): Promise<Prompt | null> {
  const prompt = (
    evidence: string,
    reason: string,
    action: string,
    href: string,
    limit: string,
  ): Prompt => ({
    category: c,
    evidence,
    reason,
    action,
    href,
    limit,
    at: new Date().toISOString(),
  });
  switch (c) {
    case "Routine": {
      const date = new Date().toISOString().slice(0, 10);
      return (await db.dailyRoutine.findUnique({
        where: { userId_date: { userId: user.id, date } },
      }))
        ? null
        : prompt(
            "No entry for " + date + " UTC",
            "You requested a logging reminder.",
            "Log today",
            "/daily-log",
            "Only record what you observed.",
          );
    }
    case "Proposals": {
      const h = await optimize(user);
      const n =
        "items" in h
          ? h.items?.filter((x) => x.status === "pending").length
          : 0;
      return n
        ? prompt(
            n + " pending proposals",
            "Your planner has drafts.",
            "Review proposals",
            "/planner",
            "Check freshness before approval.",
          )
        : null;
    }
    case "Learning": {
      const { due } = await readLearning(user, { view: "summary" });
      return due
        ? prompt(
            due + " due review items",
            "The selected review dates have arrived.",
            "Review queue",
            "/goals",
            "This does not measure recall.",
          )
        : null;
    }
    case "Decisions": {
      const life = await readLife(user, { view: "summary" });
      const pending = "pending" in life ? life.pending : 0;
      return pending
        ? prompt(
            pending + " pending reviews",
            "A decision reached its review date.",
            "Inspect criteria",
            "/journal",
            "No outcome is assumed.",
          )
        : null;
    }
    case "Experiments": {
      const n = (await listLab(user, undefined, true)).index.filter(
        (x) => x.pending,
      ).length;
      return n
        ? prompt(
            n + " assigned observations today",
            "Your protocol includes today.",
            "View protocol",
            "/experiments",
            "Log only observed outcomes.",
          )
        : null;
    }
    case "Recovery": {
      const history = await optimize(user);
      const items = "items" in history ? history.items : [];
      const n = items?.filter(
        (x) => x.status === "pending" && x.payload.input.settings.event,
      ).length;
      return n
        ? prompt(
            n + " pending recovery drafts",
            "Review the proposed changes before deciding.",
            "Inspect proposals",
            "/planner",
            "Recheck constraints and freshness.",
          )
        : null;
    }
    case "Capacity": {
      const { tasks, capacity } = await inspectDay(user);
      return tasks > capacity && tasks > 0
        ? prompt(
            tasks + " movable minutes vs " + capacity + " available",
            "The current draft exceeds estimated capacity.",
            "Check time budget",
            "/planner",
            "Availability may use planner defaults.",
          )
        : null;
    }
    case "Goals": {
      const { goal: g } = await forecastReport(user, "forecast");
      return g?.status === "possible shortfall" && g.measured > 0
        ? prompt(
            g.gap + " study minutes remaining",
            "Historical pace may leave a gap.",
            "Inspect forecast",
            "/analytics",
            "Statistical estimate only.",
          )
        : null;
    }
    case "Memory":
      return db.$transaction(async (tx) => {
        await scope(tx, user);
        const a = account(user),
          c = await controls(tx, a);
        if (!c.collection || !c.use) return null;
        const n = (await memories(tx, a)).filter(
          (x) => x.status === "STALE",
        ).length;
        return n
          ? prompt(
              n + " stale references",
              "Evidence changed or expired.",
              "Review evidence",
              "/memory",
              "Nothing is automatically reactivated.",
            )
          : null;
      });
  }
}
export async function preferencesFor(userId: string) {
  const row = await db.userSettings.findUnique({
    where: { userId },
    select: { interventions: true, updatedAt: true },
  });
  const day = new Date().toISOString().slice(0, 10);
  const data: State = row?.interventions
    ? state.parse(row.interventions)
    : { prefs: defaults, day, count: 0, history: {} };
  if (day !== data.day) {
    data.day = day;
    data.count = 0;
  }
  return { data, row };
}
export async function intervene(user: Owner, raw: unknown) {
  const a = intervention.parse(raw),
    userId = user.id,
    { data, row } = await preferencesFor(userId);
  let item: Prompt | null = null,
    unavailable = false;
  if (a.action === "settings") data.prefs = a.prefs;
  if (a.action === "feedback") {
    if (!data.prefs.enabled || !data.history[a.category]) throw Error();
    data.history[a.category] = {
      feedback: a.feedback,
      until:
        Date.now() +
        3600000 *
          (a.feedback === "later" ? 1 : a.feedback === "irrelevant" ? 168 : 24),
    };
  }
  if (a.action === "check") {
    const start = Date.now();
    for (const c of eligible(data, new Date())) {
      if (Date.now() - start > 15000) {
        unavailable = true;
        break;
      }
      try {
        item = await evaluate(user, c);
      } catch {
        unavailable = true;
      }
      if (item) {
        if (!eligible(data, new Date()).includes(c))
          return { prefs: data.prefs, item: null };
        data.count++;
        data.history[c] = { feedback: "shown", until: Date.now() + 86400000 };
        break;
      }
    }
    if (!item) return { prefs: data.prefs, item: null, unavailable };
  }
  if (row) {
    const r = await db.userSettings.updateMany({
      where: { userId, updatedAt: row.updatedAt },
      data: { interventions: data },
    });
    if (!r.count) throw Error();
  } else
    await db.userSettings.create({ data: { userId, interventions: data } });
  return { prefs: data.prefs, item };
}
