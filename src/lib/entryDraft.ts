import { z } from "zod";
import { calculateSleepDuration } from "./durationUtils";
import { dateKey, shift } from "./behavior";
export const draftFields = z
  .object({
    studyMinutes: z.number().int().min(0).max(1440).optional(),
    studySubject: z.string().max(150).optional(),
    bedtime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional(),
    wakeTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional(),
    nightSleepHours: z.number().min(0).max(24).optional(),
    runDistanceKm: z.number().min(0).max(500).optional(),
    workoutDurationMinutes: z.number().int().min(0).max(1440).optional(),
    hobbyType: z.string().max(120).optional(),
    hobbyDurationMinutes: z.number().int().min(0).max(1440).optional(),
    notes: z.string().max(1500).optional(),
  })
  .strict();
export const draftSchema = z
  .object({
    kind: z.enum(["routine", "plan"]),
    date: dateKey,
    fields: draftFields,
  })
  .strict()
  .refine(
    (draft) => Object.keys(draft.fields).length > 0,
    "No activity was identified.",
  );
export type Draft = z.infer<typeof draftSchema>;
export function localDraft(input: string, today: string): Draft {
  const words: Record<string, string> = {
    zero: "0",
    one: "1",
    two: "2",
    three: "3",
    four: "4",
    five: "5",
    six: "6",
    seven: "7",
    eight: "8",
    nine: "9",
    ten: "10",
    eleven: "11",
    twelve: "12",
  };
  const text = input.replace(
    /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?=\s*(?:h(?:ou)?rs?|min(?:ute)?s?|km|kilomet))/gi,
    (word) => words[word.toLowerCase()],
  );
  if (
    /\b(?:didn['’]?t|did not|maybe|might|either|between|about|around)\b|\d\s*(?:-|–|to)\s*\d+\s*(?:hours?|mins?|minutes?|km)\b/i.test(
      text,
    )
  ) {
    throw Error("Use a single confirmed value for each activity.");
  }
  const dates = (
    text.match(/\b(?:\d{4}-\d{2}-\d{2}|today|yesterday|tomorrow)\b/gi) ?? []
  )
    .map((value) => value.toLowerCase())
    .map((value) =>
      value === "today"
        ? today
        : value === "yesterday"
          ? shift(today, -1)
          : value === "tomorrow"
            ? shift(today, 1)
            : value,
    );
  if (new Set(dates).size > 1) throw Error("Use one date per entry.");
  if (
    !dates.length &&
    /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|last|next|ago)\b|\d{1,2}\/\d{1,2}/i.test(
      text,
    )
  ) {
    throw Error("Use an explicit date in YYYY-MM-DD format.");
  }
  const date = dates[0] ?? today;
  const kind =
    date > today || /\bplan(?:ned)?\b/i.test(text) ? "plan" : "routine";
  const fields: Draft["fields"] = {};
  const units = String.raw`(-?\d+(?:\.\d+)?)\s*(hours?|hrs?|minutes?|mins?)\b(?:\s*(?:and\s+)?(\d+)\s*(?:minutes?|mins?)\b)?`;
  const duration = (match: RegExpMatchArray, index: number) => {
    const n = match[index],
      u = match[index + 1],
      extra = match[index + 2];
    const parts = n.match(/^(\d+)\.(\d{2})$/);
    if (
      Number(n) < 0 ||
      (extra && (!/^h/i.test(u) || n.includes(".") || Number(extra) > 59))
    ) {
      throw Error("Use a positive duration with valid hours and minutes.");
    }
    if (!/^h/i.test(u)) return Math.round(Number(n));
    if (parts) {
      if (Number(parts[2]) > 59)
        throw Error("Minutes in dot notation must be between 00 and 59.");
      return Number(parts[1]) * 60 + Number(parts[2]);
    }
    return Math.round(Number(n) * 60) + Number(extra ?? 0);
  };
  const study = text.match(
    new RegExp(
      String.raw`\b(?:study|studied)\s+(?:(?:([^,;.!?]{1,75}?)\s+)?for\s+)?` +
        units,
      "i",
    ),
  );
  const alt = text.match(
    new RegExp(units + String.raw`\s+(?:of\s+)?study\b`, "i"),
  );
  if (study) {
    fields.studyMinutes = duration(study, 2);
    if (study[1]) fields.studySubject = study[1].trim();
  } else if (alt) fields.studyMinutes = duration(alt, 1);

  const run = text.match(
    /\b(?:ran|run|running)\s+(-?\d+(?:\.\d+)?)\s*(?:km|kilometers?|kilometres?)\b/i,
  );
  if (run) fields.runDistanceKm = Number(run[1]);
  const workout =
    text.match(
      new RegExp(
        String.raw`\b(?:worked out|workout|exercise|exercised)\s+(?:for\s+)?` +
          units,
        "i",
      ),
    ) ??
    text.match(
      new RegExp(units + String.raw`\s+of\s+(?:exercise|workout)\b`, "i"),
    );
  if (workout) fields.workoutDurationMinutes = duration(workout, 1);
  const sleep = text.match(
    /\b(?:slept|sleep) from (\d{1,2})(?::(\d{2}))?\s*(am|pm) to (\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i,
  );
  const sleepDuration = text.match(
    new RegExp(String.raw`\b(?:slept|sleep)\s+(?:for\s+)?` + units, "i"),
  );
  if (sleep) {
    const clock = (h: string, m: string, ap: string) => {
      if (Number(h) < 1 || Number(h) > 12 || Number(m ?? 0) > 59)
        throw Error("Use valid AM or PM times.");
      return (
        String((Number(h) % 12) + (/pm/i.test(ap) ? 12 : 0)).padStart(2, "0") +
        ":" +
        (m || "00")
      );
    };
    const start = clock(sleep[1], sleep[2], sleep[3]);
    const end = clock(sleep[4], sleep[5], sleep[6]);
    if (start === end)
      throw Error(
        "Specify sleep duration when start and end times are the same.",
      );
    if (kind === "plan")
      fields.nightSleepHours = calculateSleepDuration(start, end)?.hours;
    else {
      fields.bedtime = start;
      fields.wakeTime = end;
    }
  } else if (sleepDuration)
    fields.nightSleepHours = duration(sleepDuration, 1) / 60;

  const hobby = text.match(
    new RegExp(
      String.raw`\b(read|reading|meditated|meditate|meditation|journaled|journaling|hobby)\s+(?:for\s+)?` +
        units,
      "i",
    ),
  );
  if (hobby) {
    const label = hobby[1].toLowerCase();
    fields.hobbyType = label.startsWith("read")
      ? "Reading"
      : label.startsWith("meditat")
        ? "Meditation"
        : label.startsWith("journal")
          ? "Journaling"
          : "Personal time";
    fields.hobbyDurationMinutes = duration(hobby, 2);
  }
  if (!Object.keys(fields).length)
    throw Error("Include an activity with its duration or distance.");
  const result = draftSchema.safeParse({ date, kind, fields });
  if (!result.success) throw Error("Check the date and activity values.");
  return result.data;
}
