import { getLocalDateString, parseLocalDate } from "./dateUtils";
import { planFields, type PlanBlock } from "./planBlocks";
export function moveDay(date: string, by: number) {
  const d = parseLocalDate(date);
  d.setDate(d.getDate() + by);
  return getLocalDateString(d);
}
export function blockKey(b: PlanBlock, i: number) {
  return JSON.stringify([i, b.kind, b.label.trim(), b.minutes]);
}
export function completedBlocks(
  raw: string | null | undefined,
  blocks: PlanBlock[],
) {
  const saved = planFields(raw).routineOsChecked;
  return blocks.map(
    (b, i) => Array.isArray(saved) && saved.includes(blockKey(b, i)),
  );
}
export function checkSummary(
  rows: { date: string; state: string }[],
  from: string,
  to: string,
) {
  const records = rows.filter((r) => r.date >= from && r.date <= to);
  return {
    done: records.filter((r) => r.state === "done").length,
    observed: records.length,
  };
}
export function daysBetween(start: string, end: string) {
  const days: string[] = [];
  for (let d = start; d <= end && days.length < 366; d = moveDay(d, 1))
    days.push(d);
  return days;
}
