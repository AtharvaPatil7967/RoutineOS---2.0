import { z } from "zod";
export const categories = [
  "Learning",
  "Decisions",
  "Experiments",
  "Recovery",
  "Capacity",
  "Goals",
  "Memory",
  "Proposals",
  "Routine",
] as const;
export const category = z.enum(categories);
export type Category = z.infer<typeof category>;
const hour = z.number().int().min(0).max(23);
export const preferences = z.strictObject({
  enabled: z.boolean(),
  categories: z.array(category).max(categories.length),
  start: hour,
  end: hour,
});
export type Preferences = z.infer<typeof preferences>;
export const defaults: Preferences = {
  enabled: false,
  categories: ["Learning", "Decisions"],
  start: 22,
  end: 7,
};
export const state = z.strictObject({
  prefs: preferences,
  day: z.iso.date(),
  count: z.number().int().min(0).max(3),
  history: z.partialRecord(
    category,
    z.strictObject({
      until: z.number(),
      feedback: z.enum(["dismiss", "later", "useful", "irrelevant", "shown"]),
    }),
  ),
});
export type State = z.infer<typeof state>;
export const intervention = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("settings"), prefs: preferences }),
  z.strictObject({ action: z.literal("check") }),
  z.strictObject({
    action: z.literal("feedback"),
    category,
    feedback: z.enum(["dismiss", "later", "useful", "irrelevant"]),
  }),
]);
export type Prompt = {
  category: Category;
  evidence: string;
  reason: string;
  action: string;
  href: string;
  limit: string;
  at: string;
};
export function eligible(s: State, when: Date) {
  const { enabled, start, end, categories } = s.prefs,
    h = when.getUTCHours();
  const quiet = start > end ? h >= start || h < end : h >= start && h < end;
  if (
    !enabled ||
    quiet ||
    (s.day === when.toISOString().slice(0, 10) && s.count >= 3)
  )
    return [];
  return [...new Set(categories)].filter(
    (c) => (s.history[c]?.until ?? 0) <= +when,
  );
}
