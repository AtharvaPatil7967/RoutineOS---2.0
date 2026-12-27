import { z } from "zod";
import { planInput } from "./input";
import { blockList } from "./planBlocks";

export const templatePlan = planInput
  .omit({
    date: true,
    expectedUpdatedAt: true,
    customFields: true,
  })
  .extend({
    customFields: z.object({ timeBlocks: blockList }).optional(),
  });

export type TemplatePlan = z.infer<typeof templatePlan>;
export type SavedTemplate = {
  id: string;
  name: string;
  plan: TemplatePlan;
  updatedAt: string;
};

export function templateFromPlan(plan: TemplatePlan) {
  return {
    plannedStudyHours: plan.plannedStudyHours,
    plannedSleepHours: plan.plannedSleepHours,
    plannedRunKm: plan.plannedRunKm,
    plannedWorkoutMinutes: plan.plannedWorkoutMinutes,
    plannedHobby: plan.plannedHobby,
    notes: plan.notes,
    customFields: JSON.stringify(plan.customFields ?? {}),
  };
}
