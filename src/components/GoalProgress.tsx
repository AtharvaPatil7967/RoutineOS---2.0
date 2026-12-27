import Link from "next/link";
import type { goalsWithProgress } from "@/lib/goalHistory";

export default function GoalProgress({
  goals,
  title,
}: {
  goals: ReturnType<typeof goalsWithProgress>;
  title: string;
}) {
  return (
    <section className="panel stack">
      <h2>{title}</h2>
      {goals.length > 0 && <p>Targets in effect at the end of this period.</p>}
      {goals.map((goal) => (
        <div key={goal.id} className="notice stack">
          <b>{goal.type.toLowerCase().replaceAll("_", " ")}</b>
          {goal.targetValue === null ? (
            <small>No target was recorded for this period.</small>
          ) : (
            <>
              <span>
                {goal.amount ?? "No observations"} / {goal.targetValue}
                {goal.achieved ? " · Achieved" : ""}
              </span>
              <small>Effective {goal.effectiveDate}</small>
              {goal.targetValue > 0 && goal.amount !== null && (
                <progress
                  aria-label={
                    goal.type.toLowerCase().replaceAll("_", " ") + " progress"
                  }
                  value={goal.amount}
                  max={goal.targetValue}
                />
              )}
            </>
          )}
        </div>
      ))}
      {!goals.length && <Link href="/goals">Set a goal</Link>}
    </section>
  );
}
