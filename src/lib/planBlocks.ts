import { z } from "zod";
export const blockSchema = z.object({
  label: z.string().trim().min(1).max(80),
  kind: z.enum(["study", "break", "exercise", "personal"]),
  minutes: z.number().int().min(1).max(480),
});
export const blockList = z
  .array(blockSchema)
  .max(16)
  .refine((b) => b.reduce((s, v) => s + v.minutes, 0) <= 1440);
export type PlanBlock = z.infer<typeof blockSchema>;
export function planFields(
  raw: string | null | undefined,
): Record<string, unknown> {
  try {
    const value = JSON.parse(raw || "{}");
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
  } catch {
    return {};
  }
}
export function readBlocks(raw: string | null | undefined) {
  const b = blockList.safeParse(planFields(raw).timeBlocks);
  return b.success ? b.data : [];
}
export function studyBlocks(minutes: number): PlanBlock[] {
  const blocks: PlanBlock[] = [];
  let remaining = minutes;
  while (remaining > 0 && blocks.length < 15) {
    const n = Math.min(remaining, Math.max(45, Math.ceil(minutes / 8)));
    blocks.push({ label: "Study", kind: "study", minutes: n });
    remaining -= n;
    if (remaining > 0)
      blocks.push({ label: "Break", kind: "break", minutes: 5 });
  }
  return blocks;
}
