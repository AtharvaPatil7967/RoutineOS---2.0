"use client";
import { useState, useEffect, useCallback, useRef, memo } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { Orbit, HabitMap, LabSummary } from "@/components/ui/Aurora";
import Link from "next/link";
import {
  ArrowUpRight,
  Plus,
  BookOpen,
  Moon,
  Activity,
  Dumbbell,
  Heart,
  Sparkles,
  Target,
  ListChecks,
  ChevronRight,
  History,
  ChartNoAxesCombined,
  Timer,
  CalendarDays,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getLocalDateString, formatDisplayDate } from "@/lib/dateUtils";
import { study } from "@/lib/behavior";
import type { DashboardData } from "@/lib/contracts";
import Achievement from "@/components/Achievement";
import StudyRhythm from "@/components/ui/StudyRhythm";
import {
  Workspace,
  Panel,
  SectionHeader,
  SplitPanel,
  Metric,
  Progress,
  Feedback,
  PageHeader,
} from "@/components/ui/Workspace";
import { Button } from "@/components/ui/Controls";
import { completedBlocks, moveDay } from "@/lib/dayView";
import type { DailyPlan } from "@prisma/client";
import { readBlocks } from "@/lib/planBlocks";
const RoutineModal = dynamic(() => import("@/components/modals/RoutineModal"));
const ForecastLink = dynamic(() =>
  import("@/components/ui/Forecast").then((m) => m.ForecastLink),
);
const LifeSummary = dynamic(() =>
  import("@/components/life/Common").then((m) => m.LifeSummary),
);
const LearningSummary = dynamic(() =>
  import("@/components/ui/LearningSummary").then((m) => m.LearningSummary),
);
const MemorySummary = dynamic(() =>
  import("@/components/ui/Memory").then((m) => m.MemorySummary),
);

const SecondaryPanels = memo(function SecondaryPanels() {
  const anchor = useRef<HTMLDivElement>(null);
  const [visible, show] = useState(false);
  useEffect(() => {
    if (!anchor.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) show(true);
      },
      { rootMargin: "600px" },
    );
    observer.observe(anchor.current);
    return () => observer.disconnect();
  }, []);
  return visible ? (
    <>
      <LabSummary />
      <MemorySummary />
      <LearningSummary />
      <LifeSummary />
    </>
  ) : (
    <div ref={anchor} className="skeleton" aria-hidden="true" />
  );
});
function Schedule({
  today,
  plan,
}: {
  today: string;
  plan: DashboardData["todayPlan"];
}) {
  const [offset, pick] = useState(0);
  const date = moveDay(today, offset);
  const [plans, setPlans] = useState<DailyPlan[] | null>(null);
  const [error, failed] = useState(false);
  const [requested, requestPlans] = useState(false);
  useEffect(() => {
    if (!requested) return;
    const abort = new AbortController();
    fetch(
      "/api/plans?startDate=" +
        moveDay(today, 1) +
        "&endDate=" +
        moveDay(today, 7),
      { signal: abort.signal },
    )
      .then(async (r) => {
        if (!r.ok) throw Error();
        const d = await r.json();
        if (!abort.signal.aborted) setPlans(d.plans);
      })
      .catch(() => {
        if (!abort.signal.aborted) failed(true);
      });
    return () => abort.abort();
  }, [today, requested]);
  const selected =
    offset === 0 ? plan : plans?.find((item) => item.date === date);
  const blocks = readBlocks(selected?.customFields);
  const checked = completedBlocks(selected?.customFields, blocks);
  return (
    <Panel className="au-schedule">
      <SectionHeader title="Daily schedule" icon={CalendarDays}>
        <Link className="os-text-link" href={"/planner?date=" + date}>
          {blocks.length ? "Check tasks" : "Open My Day"}{" "}
          <ArrowUpRight size={15} />
        </Link>
      </SectionHeader>
      <div
        className="au-dates"
        role="group"
        aria-label="Today and the next seven days"
      >
        {Array.from({ length: 8 }, (_, i) => {
          const d = moveDay(today, i);
          return (
            <button
              type="button"
              key={d}
              aria-pressed={offset === i}
              aria-label={
                (i === 0 ? "Today, " : "") +
                formatDisplayDate(d, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })
              }
              onClick={() => {
                if (i > 0) requestPlans(true);
                pick(i);
              }}
            >
              {formatDisplayDate(d, { weekday: "short" })}
              <b>{d.slice(-2)}</b>
              {(i === 0 ? plan : plans?.some((p) => p.date === d)) && <i />}
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="au-slots">
        {offset > 0 && (error || plans === null) ? (
          <Feedback kind={error ? "error" : "loading"}>
            {error ? "Upcoming plans unavailable." : "Checking plans…"}
          </Feedback>
        ) : (
          <>
            <div className="au-label">
              {offset === 0
                ? "Today"
                : formatDisplayDate(date, {
                    month: "short",
                    day: "numeric",
                  })}{" "}
              ·{" "}
              {blocks.length
                ? blocks.length +
                  " planned " +
                  (blocks.length === 1 ? "block" : "blocks")
                : "No time blocks"}
            </div>
            {selected?.notes && <p>{selected.notes}</p>}
            {blocks.map((b, i) => (
              <Link
                key={date + i}
                className="au-slot"
                data-type={b.kind}
                href={"/planner?date=" + date}
              >
                <span>{checked[i] ? "✓ Done" : "○ Open"}</span>
                <b>{b.label}</b>
                <span>{b.minutes} min</span>
              </Link>
            ))}
            {!blocks.length && (
              <Link className="os-text-link" href={"/planner?date=" + date}>
                {selected ? "Review plan" : "Plan this day"} →
              </Link>
            )}
          </>
        )}
      </div>
      <details
        onToggle={(e) => {
          if (e.currentTarget.open) requestPlans(true);
        }}
      >
        <summary>Next seven days</summary>
        <Link
          href={"/planner?date=" + moveDay(today, 1)}
          className="os-text-link"
        >
          Plan tomorrow →
        </Link>
        {error ? (
          <Feedback kind="error">Upcoming plans unavailable.</Feedback>
        ) : plans === null ? (
          <Feedback kind="loading">Checking plans…</Feedback>
        ) : !plans.length ? (
          <p>No upcoming plans saved. Pick a date in My Day to start.</p>
        ) : (
          plans.map((plan) => (
            <Link
              className="dated-row"
              key={plan.id}
              href={"/planner?date=" + plan.date}
            >
              <time>{plan.date}</time>
              <span>
                {plan.notes ||
                  readBlocks(plan.customFields)[0]?.label ||
                  "Review targets"}
              </span>
              <ChevronRight size={16} />
            </Link>
          ))
        )}
      </details>
    </Panel>
  );
}
function Goals({ items }: { items: DashboardData["goalsProgress"] }) {
  const [index, select] = useState(0);
  const goal = items[index] || items[0];
  return (
    <Panel className="au-goals">
      <SectionHeader title="Goal progress" icon={Target}>
        <Link href="/goals" className="os-text-link">
          View goals <ArrowUpRight size={15} />
        </Link>
      </SectionHeader>
      {goal ? (
        <>
          <div className="au-goal-preview" aria-live="polite">
            <Orbit value={goal.percentage}>
              <b>{goal.percentage}%</b>
            </Orbit>
            <div>
              <div className="au-label">{goal.period.toLowerCase()}</div>
              <h3>{goal.type.replaceAll("_", " ").toLowerCase()}</h3>
              <p>
                {goal.currentValue} / {goal.targetValue} {goal.unit}
              </p>
              {items.length > 1 && (
                <button
                  type="button"
                  className="os-text-link"
                  onClick={() => select((index + 1) % items.length)}
                >
                  Next goal <ChevronRight size={16} />
                </button>
              )}
            </div>
          </div>
          <div className="os-stack">
            {" "}
            {items.slice(0, 5).map((g) => (
              <div key={g.id} className="os-goal">
                <div>
                  <span>
                    {g.type.replaceAll("_", " ").toLowerCase()} ·{" "}
                    {g.period.toLowerCase()}
                  </span>
                  <b>
                    {g.currentValue} / {g.targetValue} {g.unit}
                  </b>
                </div>
                <Progress
                  label={g.type.replaceAll("_", " ")}
                  percent={g.percentage}
                />
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="au-no-goal">
          <Image
            unoptimized
            src="/aurora/achievement.webp"
            alt=""
            width={96}
            height={96}
          />
          <p>Set a daily, weekly or monthly target to track your progress.</p>
          <Link href="/goals" className="os-text-link">
            Create a goal →
          </Link>
        </div>
      )}
    </Panel>
  );
}
export default function Dashboard() {
  const { user } = useAuth(),
    [data, setData] = useState<DashboardData | null>(null),
    [error, setError] = useState(""),
    [edit, setEdit] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    try {
      const r = await fetch("/api/dashboard?today=" + getLocalDateString(), {
        signal: controller.signal,
      });
      if (!r.ok) throw Error();
      const payload = await r.json();
      if (controller.signal.aborted) return;
      setData(payload);
      setError("");
    } catch {
      if (!controller.signal.aborted) setError("Your overview could not load.");
    }
  }, []);
  useEffect(() => {
    const initial = setTimeout(refresh, 0);
    window.addEventListener("routine_updated", refresh);
    window.addEventListener("plan_updated", refresh);
    return () => {
      clearTimeout(initial);
      pending.current?.abort();
      window.removeEventListener("routine_updated", refresh);
      window.removeEventListener("plan_updated", refresh);
    };
  }, [refresh]);
  if (error)
    return (
      <div className="page">
        <p role="alert">{error}</p>
        <button className="button" onClick={refresh}>
          Retry
        </button>
      </div>
    );
  if (!data)
    return (
      <Workspace>
        <Feedback kind="loading">Loading your day…</Feedback>
        <div className="skeleton" aria-hidden="true" />
      </Workspace>
    );
  const r = data.todayRoutine,
    p = data.todayPlan,
    w = data.weekSummary;
  const actualStudy = r ? study(r) : null;
  const metrics = [
    [BookOpen, "Study", actualStudy, "h"],
    [Moon, "Sleep", r?.totalSleepHours, "h"],
    [Activity, "Running", r?.runDistanceKm, "km"],
    [Dumbbell, "Workout", r?.workoutDurationMinutes, "min"],
    [Heart, "Personal time", r?.hobbyDurationMinutes, "min"],
  ] as const;
  const blocks = readBlocks(p?.customFields);
  const { done, scheduled, next } = data.todayHabits;
  const planAction = p
    ? r
      ? "Compare with actual"
      : "Review today’s plan"
    : "Plan today";
  return (
    <Workspace className="os-center">
      <div className="au-pair">
        <div className="os-landscape">
          <PageHeader
            title={"Hello, " + (user?.name?.split(" ")[0] || "there") + "."}
            context={
              <span className="os-date">
                <CalendarDays size={15} />
                {formatDisplayDate(data.todayDate, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              </span>
            }
          >
            <div className="actions">
              <Button onClick={() => setEdit(true)}>
                <Plus size={17} />
                {r ? "Edit today's entry" : "Log today's routine"}
              </Button>
              <Link className="os-btn" data-tone="secondary" href="/focus">
                <Timer size={17} />
                Start focus
              </Link>
            </div>
          </PageHeader>
        </div>
        <Panel className="au-copilot">
          <Image
            unoptimized
            decoding="async"
            src="/aurora/copilot.webp"
            alt=""
            width={168}
            height={168}
          />
          <SectionHeader title="AI Copilot" icon={Sparkles} />
          <p>
            {w.loggedDays
              ? w.loggedDays + " of 7 days logged this week."
              : "Start your weekly summary with a log."}
          </p>
          <Link
            className="os-text-link"
            href="/assistant?q=How%20productive%20was%20I%20this%20week%3F"
          >
            Ask AI Copilot <ArrowUpRight size={15} />
          </Link>
        </Panel>
      </div>
      {user && (
        <Achievement
          userId={user.id}
          week={data.streaks.longestLoggingStreak >= 7}
          goal={data.goalsProgress.some((g) => g.isAchieved)}
        />
      )}
      <div className="au-pair">
        {" "}
        <StudyRhythm
          days={data.weekDays}
          hours={
            data.weekDays.some((d) => d.hours !== null)
              ? w.totalStudyHours
              : null
          }
          logged={w.loggedDays}
        />
        <Goals items={data.goalsProgress} />
      </div>
      <div className="au-pair">
        <Schedule today={data.todayDate} plan={p} />
        <HabitMap today={data.todayDate} rows={data.habitWeek} />
      </div>
      <Panel>
        <SectionHeader title="Today’s activities">
          <span className="os-score">
            Daily score <b>{data.todayScore?.totalScore ?? "—"}</b>
          </span>
        </SectionHeader>
        <div className="os-metrics">
          {metrics.map(([icon, title, value, unit]) => (
            <Metric
              key={title}
              title={title}
              icon={icon}
              value={value}
              unit={unit}
            />
          ))}
        </div>
      </Panel>

      <SplitPanel>
        {" "}
        <Panel>
          <SectionHeader title="Today’s priorities">
            <Link href="/planner" className="os-text-link">
              Planner <ArrowUpRight size={15} />
            </Link>
          </SectionHeader>
          <Link
            className="os-task"
            href={
              p ? "/calendar?date=" + p.date : "/planner?date=" + data.todayDate
            }
            aria-label={planAction}
          >
            <span className="os-tile">
              <CalendarDays size={20} />
            </span>
            <div>
              <strong>{planAction}</strong>
              <p>
                {p?.notes ||
                  (blocks.length
                    ? blocks.length + " time blocks planned"
                    : p
                      ? "Open your daily plan"
                      : "Set a study target or add time blocks.")}
              </p>
            </div>
            <ChevronRight size={17} />
          </Link>
          <Link className="os-task" href="/habits" aria-label="Open habits">
            <span className="os-tile">
              <ListChecks size={20} />
            </span>
            <div>
              <strong>{next || "Today’s habits"}</strong>
              <p>
                {scheduled
                  ? done + " of " + scheduled + " complete"
                  : "No habits scheduled today"}
              </p>
            </div>
            <ChevronRight size={17} />
          </Link>
          <Link className="os-task" href="/goals">
            <span className="os-tile">
              <Target size={20} />
            </span>
            <div>
              <strong>Goal progress</strong>
              <p>
                {data.goalsProgress.length
                  ? data.goalsProgress.filter((g) => g.isAchieved).length +
                    " of " +
                    data.goalsProgress.length +
                    (data.goalsProgress.length === 1
                      ? " goal reached"
                      : " goals reached")
                  : "Set your first goal"}
              </p>
            </div>
            <ChevronRight size={17} />
          </Link>
        </Panel>
        <Panel className="os-stack">
          <SectionHeader title="Behavioral overview" icon={Sparkles} />
          <ForecastLink />
          <Link
            href={"/planner?optimize=1&date=" + data.todayDate}
            className="os-text-link"
          >
            Optimize today’s plan <ArrowUpRight size={15} />
          </Link>
          <Link href="/simulation" className="os-text-link">
            Open Simulation Studio <ArrowUpRight size={15} />
          </Link>
          <Link href="/digital-twin" className="os-text-link">
            Open Digital Twin <ArrowUpRight size={15} />
          </Link>
          <p>
            {w.loggedDays
              ? w.loggedDays +
                " of 7 days logged this week. Check coverage before comparing weeks."
              : "Log your first activity to start building a behavioral profile."}
          </p>{" "}
          {p?.plannedStudyHours != null && (
            <div className="os-goal">
              <div>
                <span>Study today</span>
                <b>
                  {actualStudy == null ? "Unlogged" : actualStudy + " h"} /{" "}
                  {p.plannedStudyHours} h planned
                </b>
              </div>
              {actualStudy != null && p.plannedStudyHours > 0 && (
                <Progress
                  label="Study compared with plan"
                  percent={(100 * actualStudy) / p.plannedStudyHours}
                />
              )}
            </div>
          )}
          <Link className="os-text-link" href="/analytics">
            Explore activity trends →
          </Link>
        </Panel>
      </SplitPanel>
      <SplitPanel>
        <Panel className="os-stack">
          <SectionHeader title="Recent history" icon={History}>
            <Link className="os-text-link" href="/daily-log">
              Daily log <ArrowUpRight size={15} />
            </Link>
          </SectionHeader>
          {data.recentRoutines.map((d) => (
            <Link
              className="os-history"
              key={d.id}
              href={"/calendar?date=" + d.date}
            >
              <span>
                {formatDisplayDate(d.date, { month: "short", day: "numeric" })}
              </span>
              <small>
                {d.studySubject || d.status.toLowerCase().replaceAll("_", " ")}
              </small>
              <ChevronRight size={16} />
            </Link>
          ))}
          {!data.recentRoutines.length && (
            <Feedback kind="empty">
              Your saved activities will appear here.
            </Feedback>
          )}
        </Panel>
        <Panel className="os-stack">
          <SectionHeader title="Active streaks" icon={ChartNoAxesCombined} />
          {data.recentRoutines.length ? (
            Object.entries(data.streaks)
              .filter(([k]) => k !== "longestLoggingStreak")
              .map(([key, n]) => (
                <div className="os-history" key={key}>
                  <span>{key.replace("Streak", "")}</span>
                  <b>
                    {n} {n === 1 ? "day" : "days"}
                  </b>
                </div>
              ))
          ) : (
            <Feedback kind="empty">
              Log a routine to start tracking streaks.
            </Feedback>
          )}
        </Panel>
      </SplitPanel>
      <SecondaryPanels />
      {edit && (
        <RoutineModal
          isOpen
          initialDate={data.todayDate}
          initialData={r}
          onSaved={refresh}
          onClose={() => setEdit(false)}
        />
      )}
    </Workspace>
  );
}
