import { BookOpen } from "lucide-react";
export default function WeekStrip({
  days,
  hours,
}: {
  days: { label: string; hours: number | null }[];
  hours: number | null;
}) {
  const max = Math.max(1, ...days.map((d) => d.hours ?? 0));
  return (
    <section className="weekstrip">
      <header>
        <div>
          <span className="eyebrow">
            <BookOpen size={14} /> Study rhythm
          </span>
          <h3>This week</h3>
        </div>
        <strong>
          {hours ?? "—"} <small>hrs</small>
        </strong>
      </header>
      <div className="striplanes">
        {days.map((d, i) => (
          <div
            className="lane"
            key={i}
            title={
              d.label +
              " · " +
              (d.hours === null ? "Unlogged" : d.hours + " hours")
            }
          >
            <div className="lane-track">
              <i
                style={{
                  height:
                    (d.hours === null
                      ? 0
                      : Math.max(3, (d.hours / max) * 100)) + "%",
                }}
              />
            </div>
            <small>{d.label}</small>
          </div>
        ))}
      </div>
    </section>
  );
}
