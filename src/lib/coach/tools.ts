import { shift } from "../behavior";
import {
  identity,
  behavioralProfile,
  forecastReport,
  scope,
  type Owner,
} from "../intelligence";
import { readLife } from "../life";
import { period, querySchema } from "../lifeContract";
import { readLearning } from "../learning";
import { listLab } from "../lab";
import { controls, account, retrieve, graph, today } from "../knowledge";
import { querySchema as memoryQuery } from "../memoryContract";
import { prioritize } from "../learningProgress";
import { optimize, previewAlternatives } from "../optimization";
import { capacity } from "../optimizationContract";
import { library, runStudio } from "../simulation";
import { proposalSchema } from "../scenarioContract";
import db from "../db";
import { propose } from "./actions";
import {
  args,
  card,
  envelope,
  plan,
  type Args,
  type Metric,
  type Card,
  type Tool,
  type Envelope,
} from "./contract";

const spec = (
  title: string,
  href: string,
  requires: string,
  access: "read" | "calculate" | "proposal" = "read",
  permission = "Owner session",
) => ({
  title,
  href,
  requires,
  access,
  permission,
  input: args,
  output: card,
  timeout: 7000,
  onError: "withhold",
  restriction: "No writes or outbound provider calls",
});
export const registry = {
  routine: spec("Recorded routine", "/daily-log", "Daily log"),
  replay: spec("Routine Replay", "/calendar?life=replay", "Dated observations"),
  timeline: spec(
    "Life Timeline",
    "/calendar?life=timeline",
    "Timeline projection",
  ),
  decision: spec("Decision reviews", "/journal", "Current decision criteria"),
  strategy: spec(
    "Strategy review",
    "/weekly-analysis?life=review",
    "Life review",
    "calculate",
  ),
  goal: spec("Goal progress", "/goals", "Effective period target", "calculate"),
  behavior: spec(
    "Digital Twin",
    "/digital-twin",
    "Validated profile",
    "calculate",
  ),
  forecast: spec(
    "Study forecast",
    "/analytics",
    "Statistical baseline",
    "calculate",
  ),
  simulation: spec(
    "Scenario comparison",
    "/simulation",
    "Simulation Studio",
    "calculate",
  ),
  budget: spec("Time budget", "/planner", "Planner inspection", "calculate"),
  recovery: spec(
    "Recovery options",
    "/planner",
    "Phase 7 proposals",
    "calculate",
  ),
  experiments: spec("Experiment Lab", "/experiments", "Experiment protocols"),
  memory: spec(
    "Approved preferences",
    "/memory",
    "Eligible reviewed evidence",
    "read",
    "Collection and planning access",
  ),
  graph: spec(
    "Knowledge graph",
    "/memory",
    "Approved graph neighborhood",
    "read",
    "Collection and planning access",
  ),
  learning: spec("Learning progress", "/goals", "Objective rules", "calculate"),
  revision: spec("Revision queue", "/goals", "Current review items"),
  draft: spec(
    "Review your draft",
    "/daily-log",
    "Confirmed user input required",
    "proposal",
  ),
  handoff: spec(
    "Continue in workspace",
    "/planner",
    "Explicit request",
    "proposal",
  ),
} satisfies Record<Tool, ReturnType<typeof spec>>;
const m = (
  label: string,
  value: number,
  unit: Metric["unit"] = "items",
): Metric => ({ label, value: Math.round(value * 100) / 100, unit });
class Denied extends Error {}
class Timeout extends Error {}
export async function inspectDay(user: Owner) {
  const result = await optimize(user, {
    action: "inspect",
    range: { start: today(), length: 1, scenario: null },
  });
  if (!("input" in result) || !result.input) throw Error();
  const input = result.input;
  return {
    capacity: capacity(input.days[0]),
    tasks: input.effective.reduce((n, t) => n + t.minutes, 0),
  };
}
async function invoke(user: Owner, tool: Tool, a: Args): Promise<Card> {
  const r = registry[tool],
    now = today(),
    date = a.day,
    p = period(date, a.span);
  const range = p.start + " – " + p.end;
  const result = (
    metrics: Metric[],
    note: string,
    kind: Card["kind"] = "Observation",
    when = now,
    href = r.href,
    refs: string[] = [r.requires + " · " + when],
  ): Card => ({
    tool,
    title: r.title,
    kind,
    period: when,
    metrics,
    evidence: refs,
    note,
    href,
    action: "Open " + r.title,
  });
  const empty = (note: string, when = now) =>
    result([], note, "Unavailable", when);
  switch (tool) {
    case "routine":
    case "replay": {
      const data = await readLife(user, { view: "replay", date });
      if (!("row" in data) || !data.row) throw Error();
      const x = data.row,
        metrics: Metric[] = [];
      for (const k of [
        "study",
        "sleep",
        "exercise",
        "focus",
        "distance",
      ] as const)
        if (x[k] != null)
          metrics.push(m(k, x[k], k === "distance" ? "km" : "min"));
      if (x.blocks.length)
        metrics.push(
          m(
            "Checked",
            x.blocks.filter((b) => b.done && b.kind !== "break").length,
            "tasks",
          ),
        );
      if (!metrics.length && !data.events.length)
        return empty("No dated records. Missing values remain unknown.", date);
      return result(
        metrics,
        data.mode +
          ". Focus is separate from logged study. Unchecked tasks have no completion evidence.",
        "Observation",
        date,
        "/calendar?life=replay&date=" + date,
        data.events
          .slice(0, 4)
          .map((e) => e.category + " · " + e.date + " · " + e.ref.slice(0, 48))
          .concat(["Daily record · " + date]),
      );
    }
    case "timeline": {
      const data = await readLife(
        user,
        querySchema.parse({ view: "timeline", ...p }),
      );
      if (!("total" in data) || !data.total)
        return empty("No events in this period.", range);
      return result(
        [m("Matching events", data.total, "events")],
        "Includes planned and observed entries. Date-only events have no playback order.",
        "Observation",
        range,
      );
    }
    case "decision": {
      const data = await readLife(user, { view: "journal" });
      if (!("patterns" in data) || !data.items) throw Error();
      const items = data.items.filter(
        (i) => !["CANCELLED", "ARCHIVED", "DRAFT"].includes(i.state),
      );
      if (!items.length) return empty("No confirmed decisions to evaluate.");
      const evaluated = items.filter((i) => i.outcome && !i.stale);
      return result(
        [
          m(
            "Awaiting review",
            items.filter((i) => i.stage === "AWAITING_REVIEW").length,
            "decisions",
          ),
          m("Current reviews", evaluated.length, "decisions"),
          m(
            "Criteria met",
            evaluated.filter((i) => i.outcome?.status === "Met").length,
            "decisions",
          ),
        ],
        "Only current outcomes count. Open Journal to inspect original expectations and execution. Outcomes cannot establish cause.",
      );
    }
    case "strategy":
    case "goal": {
      const x = await readLife(user, { view: "review", date, span: a.span });
      if (!("report" in x) || !x.report) throw Error();
      const report = x.report,
        s = report.comparison.second;
      if (tool === "goal") {
        const g = report.goals.find((g) => g.metric === a.metric);
        if (!g)
          return empty(
            "No applicable " +
              a.span +
              " target for " +
              a.metric +
              ". Choose a goal in Goals.",
            range,
          );
        const unit = a.metric === "distance" ? "km" : "min";
        return result(
          [
            m(a.metric + " target", g.target, unit),
            ...(g.amount === null ? [] : [m("Recorded", g.amount, unit)]),
            m("Measured", g.days, "days"),
          ],
          g.amount === null
            ? "No observed total. Progress is unknown."
            : "Only measured dates contribute. A gap is not a prediction.",
          "Observation",
          range,
          r.href,
          ["Goal · " + g.id, "Recorded " + a.metric + " · " + range],
        );
      }
      return result(
        [
          m("Logged", s.logged, "days"),
          m("Checked", s.checked, "tasks"),
          m("Measured targets met", s.met, "goals"),
        ],
        "Review current evidence and coverage. " +
          (report.actions[0]?.reason ?? "No supported next action."),
        "Calculation",
        range,
        a.span === "month" ? "/monthly-review?life=review" : r.href,
        ["Life review · " + report.revision.slice(0, 12)],
      );
    }
    case "behavior": {
      const { twin } = await behavioralProfile(user, 30);
      if (twin?.state !== "available")
        return empty(
          "Current evidence is sparse, stale or unavailable. Check Digital Twin readiness.",
        );
      const values = twin.metrics
        .filter((x) => x.unit === "min" && x.value !== null && x.refs.length)
        .slice(0, 3);
      if (!values.length)
        return empty("No supported duration metric in the current profile.");
      return result(
        values.map((x) => m(x.label, x.value!, "min")),
        "Descriptive measures only. Associations cannot explain a particular outcome.",
        "Calculation",
        shift(now, -29) + " – " + now,
        r.href,
        values.map((x) => "Twin · " + x.id),
      );
    }
    case "forecast": {
      const f = await forecastReport(user, "forecast");
      if (!f.daily.length)
        return empty(
          "A baseline needs more eligible study observations. Check forecast readiness in Analytics.",
        );
      return result(
        [
          ...f.daily.map((x) => m(x.day, x.minutes, "min")),
          ...(f.weekly ? [m("Week projection", f.weekly.total, "min")] : []),
        ],
        "Weekday baseline. Future time is uncertain. " +
          (f.daily[0].band
            ? "See forecast intervals in Analytics."
            : "No supported interval for the first day."),
        "Estimate",
        f.origin,
        r.href,
        f.daily.map((x) => x.method + " · " + x.day),
      );
    }
    case "simulation": {
      if (a.minutes) {
        const input = proposalSchema.parse({
          key: "copilot",
          name: "Study tomorrow",
          start: shift(now, 1),
          length: 1,
          deadline: 1,
          target: a.minutes,
          days: [0],
          study: a.minutes,
          policy: "add",
          rate: null,
          opening: 0,
          closing: 1440,
          available: 480,
          fixed: 0,
          rest: 0,
          personal: 30,
          task: 0,
          category: "personal",
          spare: 0,
          blocks: [],
          low: null,
          high: null,
          iterations: 0,
          seed: 12,
          axis: "study",
          change: 0,
          shock: "loss",
          loss: 0,
        });
        const { report } = await runStudio(user, [input], false);
        const t = report.results[0].base.totals;
        return result(
          [
            m("Added study", input.study, "min"),
            m("Remaining", t.free, "min"),
            m("Over budget", t.over, "min"),
          ],
          "Add-mode example with an eight-hour window and half an hour reserved for personal time. Verify commitments in Studio. No plan changed.",
          "Hypothesis",
          input.start,
        );
      }
      const saved = await library(user);
      const chosen = a.scenario ? [saved[a.scenario - 1]] : saved.slice(0, 2);
      if (!chosen.length || chosen.some((x) => !x || x.stale || !x.report))
        return empty(
          "Choose a current saved scenario in Studio, or simulate study minutes for tomorrow.",
        );
      return result(
        chosen.flatMap((x, i) => [
          m(
            "Scenario " + (a.scenario ?? i + 1) + " · study",
            x.report!.results[0].base.totals.study,
            "min",
          ),
          m(
            "Scenario " + (a.scenario ?? i + 1) + " · free",
            x.report!.results[0].base.totals.free,
            "min",
          ),
        ]),
        "Most recent saves first. Windows and assumptions may differ. No outcome is guaranteed.",
        "Hypothesis",
        now,
        r.href,
        chosen.map((x) => "Scenario · " + x.id + " · " + x.input.start),
      );
    }
    case "budget": {
      const d = await inspectDay(user);
      return result(
        [
          m("Flexible capacity", d.capacity, "min"),
          m("Movable work", d.tasks, "min"),
        ],
        "Planner inspection uses default availability where unspecified. Verify protected time before scheduling.",
        "Calculation",
      );
    }
    case "recovery": {
      const source = await optimize(user, {
        action: "inspect",
        range: { start: now, length: 2, scenario: null },
      });
      if ("input" in source && source.input?.effective.length) {
        const settings = source.input.settings;
        if (a.loss)
          settings.event = {
            kind: "loss",
            origin: "hypothetical",
            task: null,
            value: a.loss,
          };
        const { input, report } = await previewAlternatives(user, settings);
        const best =
          report.candidates.find((x) => x.strategy === "stable") ??
          report.candidates[0];
        if (!best)
          return empty(
            "No verified alternative was found under the current limits. Review your commitments in My Day.",
          );
        return {
          ...result(
            [
              m("Movable before", input.effective.length, "tasks"),
              m("Assigned", best.rows.length, "tasks"),
              m("Deferred", best.deferred.length, "tasks"),
              m("Study in draft", best.metrics.study, "min"),
              ...(a.loss ? [m("Time lost today", a.loss, "min")] : []),
            ],
            "Tentative " +
              best.strategy +
              " alternative using planner defaults. Confirm availability and regenerate in My Day for approval. No schedule was changed.",
            "Proposal",
            now + " – " + shift(now, 1),
            r.href,
            [
              "Planner revision · " + settings.revision,
              "Phase 7 feasibility checks",
            ],
          ),
          action: "Review constraints in My Day",
        };
      }
      const history = await optimize(user);
      if (!("items" in history) || !history.items) throw Error();
      const pending = history.items.filter(
        (x) => x.status === "pending" && x.payload.input.settings.event,
      );
      return {
        ...result(
          [m("Pending recovery", pending.length, "plans")],
          pending.length
            ? "Review current constraints and check freshness before approving a strategy."
            : "Open My Day, confirm the disruption and inspect a minimal-change proposal. Nothing was rescheduled.",
        ),
        action: "Review recovery in My Day",
      };
    }
    case "experiments": {
      const { index, item } = await listLab(user);
      if (!index.length) return empty("No experiments to evaluate yet.");
      return result(
        [
          m(
            "Active",
            index.filter((x) => x.state === "active").length,
            "trials",
          ),
          m("Observation due", index.filter((x) => x.pending).length, "trials"),
        ],
        item?.report
          ? "Selected protocol · " +
              item.report.status +
              ". Inspect conditions and limitations in the Lab."
          : "The selected trial has no current evaluation. Ordinary observations do not establish an effect.",
        "Experiment",
      );
    }
    case "memory":
    case "graph":
      return db.$transaction(
        async (tx) => {
          await scope(tx, user);
          const owner = account(user),
            c = await controls(tx, owner);
          if (!c.collection || !c.use) throw new Denied();
          if (tool === "graph") {
            const g = await graph(
              tx,
              owner,
              memoryQuery.parse({
                view: "graph",
                mode: "actions",
                kind: "Goal",
              }),
            );
            return result(
              [
                m("Goal neighborhood", g.nodes.length),
                m("Explicit edges", g.edges.length, "links"),
              ],
              "Bounded goal neighborhood. Connections do not demonstrate progress.",
            );
          }
          const items = await retrieve(
            tx,
            owner,
            memoryQuery.parse({ view: "context", workspace: "review" }),
          );
          return result(
            [m("Eligible for review", items.length)],
            "Only confirmed, active and applicable references are included. Inspect the statements in Memory.",
            "Preference",
            now,
            r.href,
            items.length
              ? items.map((x) => "Approved · " + x.id)
              : ["Review context · " + now],
          );
        },
        { isolationLevel: "RepeatableRead" },
      );
    case "learning":
    case "revision": {
      const l = await readLearning(user, {
        view: tool === "learning" ? "studio" : "summary",
      });
      if ("due" in l && l.due !== undefined)
        return result(
          [m("Due through today", l.due, "reviews")],
          "Due dates are reminders. They do not measure forgetting.",
        );
      if (!("summary" in l) || !l.summary?.total)
        return empty("Add learning objectives before comparing evidence.");
      return result(
        [
          m("Defined", l.summary.total, "objectives"),
          m("Demonstrated", l.summary.demonstrated, "objectives"),
          m("Outstanding", l.summary.outstanding, "objectives"),
        ],
        "Uses objective completion criteria. Participation alone does not establish mastery.",
      );
    }
    case "draft": {
      const preview = await propose(user.id, a.op!);
      return {
        ...result(
          [],
          "Check the proposed values and date. Only explicit approval can save this change.",
          "Proposal",
          date,
          a.op?.kind === "goal"
            ? "/goals"
            : a.op?.kind === "revision"
              ? "/planner"
              : r.href,
        ),
        preview,
        action: "Inspect workspace",
      };
    }
    case "handoff": {
      if (a.handoff === "learning") {
        const data = await readLearning(user, { view: "studio" });
        if (!("candidates" in data) || !data.candidates)
          return empty("Learning evidence unavailable.");
        const chosen = prioritize(data.candidates, a.budget ?? 30);
        return {
          ...result(
            [
              m("Time limit", a.budget ?? 30, "min"),
              m("Eligible selections", chosen.length),
              m(
                "Suggested time",
                chosen.reduce((s, c) => s + c.minutes, 0),
                "min",
              ),
            ],
            (a.budget
              ? "Using your time limit. "
              : "Example with a thirty-minute limit. ") +
              "Review eligible objectives and due work in Learning Studio. Verify availability with the planner before approving.",
            "Proposal",
            now,
            "/goals",
            chosen.length
              ? chosen.map((c) => "Learning candidate · " + c.nodeId)
              : ["Learning queue · " + now],
          ),
          action: "Review learning plan",
        };
      }
      const target = {
        memory: "/memory",
        learning: "/goals",
        experiment: "/experiments",
        planner: "/planner",
      }[a.handoff!];
      return {
        ...result(
          [],
          "Review the inputs and generate a preview in the owning workspace. Existing approval and permission checks apply.",
          "Proposal",
          now,
          target,
        ),
        action: "Open " + a.handoff + " controls",
      };
    }
  }
}
export async function runTools(
  user: Owner,
  raw: unknown,
  signal: AbortSignal,
): Promise<Envelope> {
  const p = plan.parse(raw),
    deadline = performance.now() + 18000;
  const out: Envelope = {
    at: new Date().toISOString(),
    source: identity(user).source,
    request: crypto.randomUUID(),
    workflow: p.tools.join(" → "),
    context: p.args.op ? null : p,
    cards: [],
    trace: [],
  };
  for (const tool of p.tools) {
    signal.throwIfAborted();
    const spec = registry[tool],
      start = performance.now();
    let status: Envelope["trace"][number]["status"] = "ready",
      item: Card,
      timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (start >= deadline) throw new Timeout();
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Timeout()),
          Math.min(spec.timeout, deadline - start),
        );
      });
      item = spec.output.parse(
        await Promise.race([
          invoke(user, tool, spec.input.parse(p.args)),
          timeout,
        ]),
      );
      if (item.tool !== tool) throw Error();
      if (item.kind === "Unavailable") status = "missing";
    } catch (e) {
      status =
        e instanceof Denied
          ? "denied"
          : e instanceof Timeout
            ? "timeout"
            : "unavailable";
      item = {
        title: spec.title,
        tool,
        period: p.args.day,
        kind: "Unavailable",
        metrics: [],
        evidence: [spec.requires],
        href: spec.href,
        action: "Inspect source",
        note:
          status === "denied"
            ? "Memory collection and planning access must both be enabled. No statement was retrieved."
            : tool === "draft"
              ? "The target already exists, conflicts with this draft or cannot be changed here. Inspect the source before continuing."
              : "The source could not supply verified evidence. Try again or inspect the workspace.",
      };
    } finally {
      clearTimeout(timer);
    }
    signal.throwIfAborted();
    out.cards.push(item);
    out.trace.push({
      tool,
      ms: Math.round(performance.now() - start),
      status,
      refs: item.evidence,
    });
    if (status === "timeout") break;
  }
  if (JSON.stringify(out).length > 18000) throw Error();
  return envelope.parse(out); // Check the entire response before persistence.
}
export function explain(out: Envelope) {
  return out.cards
    .map(
      (c) =>
        c.title +
        " · " +
        c.kind +
        " · " +
        c.period +
        "\n" +
        c.metrics
          .map((m) => m.label + " " + m.value + " " + m.unit)
          .join(" · ") +
        (c.metrics.length ? "\n" : "") +
        c.note,
    )
    .join("\n\n");
}
