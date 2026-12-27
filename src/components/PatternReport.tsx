import Link from "next/link";
import type { Evidence } from "@/lib/coach/evidence";
export default function PatternReport({
  data,
}: {
  data: Pick<Evidence, "summary" | "forecast" | "period" | "days">;
}) {
  const { summary: s, forecast: f, period, days } = data,
    r = s.sleepStudy.r;
  return (
    <section className="panel stack">
      <div className="dashhead">
        <div>
          <span className="eyebrow">Behavioral review</span>
          <h2>Patterns in your records</h2>
        </div>
        <Link
          className="button"
          href={
            "/assistant?q=" +
            encodeURIComponent(
              "Review my routines from " + period.start + " to " + period.end,
            )
          }
        >
          Discuss with coach →
        </Link>
      </div>
      <p>
        {period.start} – {period.end} · {s.loggedDays} routines · {s.studyDays}{" "}
        with study time · {s.sleepDays} with sleep.
      </p>
      <div className="grid-two">
        <div>
          <b>Sleep and study</b>
          <p>
            {r === null
              ? "A correlation needs seven paired days and variation in both measures."
              : `Pearson r = ${r}. A ${Math.abs(r) < 0.3 ? "weak" : Math.abs(r) < 0.7 ? "moderate" : "strong"} ${r < 0 ? "negative" : "positive"} association in these logs. Other factors may explain it.`}{" "}
            {s.sleepStudy.n} paired days.
          </p>
        </div>
        <div>
          <b>Weekly study outlook</b>
          <p>
            {f
              ? `Recent complete weeks averaged ${f.expected} h, ranging from ${f.low} to ${f.high} h across ${f.weeks} weeks. Future weeks may fall outside this range.`
              : "Log study on every day of at least three recent weeks for a weekly estimate."}
          </p>
        </div>
      </div>
      <p>
        {s.matchedPlans
          ? `On ${s.matchedPlans} matched days, study averaged ${s.meanPlanned} h planned and ${s.meanCompleted} h recorded. The mean absolute gap was ${s.planMeanAbsoluteError} h.`
          : "No dates contain both planned and recorded study."}
      </p>
      <p>
        {s.exerciseScore.activeDays >= 3 && s.exerciseScore.restDays >= 3 ? (
          <>
            Mean recorded score was {s.exerciseScore.activeMean} across{" "}
            {s.exerciseScore.activeDays} exercise days and{" "}
            {s.exerciseScore.restMean} across {s.exerciseScore.restDays}{" "}
            explicit zero-exercise days. Exercise is itself a component of the
            score.
          </>
        ) : (
          `Exercise comparison needs at least three scored observations per group. There are ${s.exerciseScore.activeDays} exercise days and ${s.exerciseScore.restDays} explicit zero-exercise days.`
        )}
      </p>
      {days.length > 0 && (
        <div>
          <b>Study history</b>
          <div className="heatmap">
            {days.map((d) => (
              <Link
                key={d.date}
                href={"/calendar?date=" + d.date}
                aria-label={d.date + " · " + (d.hours ?? "unlogged") + " hours"}
                title={d.date + " · " + (d.hours ?? "unlogged") + " h"}
                style={{
                  background:
                    d.hours === null
                      ? "var(--inset)"
                      : d.hours === 0
                        ? "var(--line)"
                        : `hsl(156 22% ${70 - Math.min(40, d.hours * 6)}%)`,
                }}
              />
            ))}
          </div>
          <small>
            Each square opens a calendar day. Darker green indicates more study.
          </small>
        </div>
      )}
    </section>
  );
}
