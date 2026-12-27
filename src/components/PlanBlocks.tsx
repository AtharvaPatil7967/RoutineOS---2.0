"use client";
import type { PlanBlock } from "@/lib/planBlocks";
export default function PlanBlocks({
  blocks,
  change,
}: {
  blocks: PlanBlock[];
  change: (value: PlanBlock[]) => void;
}) {
  const update = (i: number, values: Partial<PlanBlock>) =>
    change(blocks.map((b, j) => (j === i ? { ...b, ...values } : b)));
  return (
    <section className="panel stack">
      <h3>Time blocks</h3>
      {blocks.map((b, i) => (
        <div className="blockrow" key={i}>
          <label>
            Activity
            <input
              required
              maxLength={80}
              value={b.label}
              onChange={(e) => update(i, { label: e.target.value })}
            />
          </label>
          <label>
            Type
            <select
              value={b.kind}
              onChange={(e) =>
                update(i, { kind: e.target.value as PlanBlock["kind"] })
              }
            >
              {["study", "break", "exercise", "personal"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Minutes
            <input
              type="number"
              min={1}
              max={480}
              required
              value={b.minutes || ""}
              onChange={(e) => update(i, { minutes: Number(e.target.value) })}
            />
          </label>
          <button
            type="button"
            onClick={() => change(blocks.filter((_, j) => i !== j))}
          >
            Remove
          </button>
        </div>
      ))}
      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={blocks.length >= 16}
          onClick={() =>
            change([...blocks, { label: "", kind: "study", minutes: 25 }])
          }
        >
          Add time block
        </button>
        <small>
          {blocks.reduce((s, b) => s + b.minutes, 0)} minutes scheduled
        </small>
      </div>
    </section>
  );
}
