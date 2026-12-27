import { z } from "zod";
const number = (limit: number, integer = false) =>
  z
    .preprocess(
      (v) =>
        v === null || v === "" ? null : typeof v === "string" ? Number(v) : v,
      (integer ? z.number().int() : z.number()).min(0).max(limit).nullable(),
    )
    .optional();
const short = z.string().max(200).nullable().optional(),
  note = z.string().max(5000).nullable().optional();
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .or(z.literal(""))
  .nullable()
  .optional();
const shared = {
  date: z.iso.date(),
  notes: note,
  expectedUpdatedAt: z.iso.datetime().optional(),
  customFields: z
    .union([z.string().max(15000), z.record(z.string(), z.unknown())])
    .nullable()
    .optional(),
};
export const routineInput = z.object({
  ...shared,
  status: z
    .enum(["COMPLETED", "PARTIALLY_COMPLETED", "MISSED", "PLANNED"])
    .optional(),
  studyDuration: z.union([z.string().max(72), z.number()]).nullish(),
  studyHours: number(24),
  studyMinutes: number(1440, true),
  studySubject: short,
  studyNotes: note,
  bedtime: time,
  wakeTime: time,
  nightSleepHours: number(24),
  afternoonSleepHours: number(12),
  totalSleepHours: number(24),
  runDistanceKm: number(1000),
  runDurationMinutes: number(1440, true),
  workoutDurationMinutes: number(1440, true),
  workoutType: short,
  steps: number(500000, true),
  hobbyType: short,
  hobbyCompleted: z.boolean().optional(),
  hobbyDurationMinutes: number(1440, true),
  hobbyNotes: note,
});
export const planInput = z.object({
  ...shared,
  plannedStudyHours: number(24),
  plannedRunKm: number(1000),
  plannedWorkoutMinutes: number(1440, true),
  plannedSleepHours: number(24),
  plannedHobby: z.boolean().optional(),
});
