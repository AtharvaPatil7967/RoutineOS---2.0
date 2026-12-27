import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { dateKey, shift } from "@/lib/behavior";
import { getEvidence } from "@/lib/coach/evidence";
import { structuredCall, providerConfig } from "@/lib/coach/provider";
import { blockList, studyBlocks } from "@/lib/planBlocks";
import { rateLimit } from "@/lib/rateLimit";
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const b = z
    .object({ date: dateKey, today: dateKey,external:z.boolean().optional() })
    .safeParse(await req.json());
  if (!b.success)
    return Response.json({ error: "Choose a valid day." }, { status: 400 });
  const end =
    b.data.date > b.data.today ? b.data.today : shift(b.data.date, -1);
  const e = await getEvidence({ start: shift(end, -27), end });
  const minutes =
    e.suggestedStudyHours === null
      ? null
      : Math.min(720, Math.round(e.suggestedStudyHours * 60));
  let blocks = studyBlocks(minutes ?? 0),
    method = "History-based plan";
  if (!user.settings?.blockExternal && b.data.external===true && providerConfig() && minutes) {
    const limited = rateLimit("planning:" + user.id, 8, 60000);
    if (limited) return limited;
    try {
      const schema = z.object({ blocks: blockList });
      const proposed = schema.parse(
        await structuredCall(
          [
            {
              role: "system",
              content:
                "Draft a balanced study timeline. Use exactly the provided number of study minutes. Include breaks. Use only study and break block types. Keep all breaks together under one hour. The user can edit everything.",
            },
            {
              role: "user",
              content: JSON.stringify({
                studyMinutes: minutes,
                averageSleepHours: e.summary.meanSleep,
                matchedStudyPlans: e.summary.matchedPlans,
              }),
            },
          ],
          "previewTimeBlocks",
          z.toJSONSchema(
            z.object({
              blocks: z.array(
                z.object({
                  label: z.string(),
                  kind: z.enum(["study", "break"]),
                  minutes: z.number().int(),
                }),
              ),
            }),
          ),
          req.signal,
        ),
      );
      if (
        proposed.blocks.every((v) => ["study", "break"].includes(v.kind)) &&
        proposed.blocks
          .filter((v) => v.kind === "study")
          .reduce((a, v) => a + v.minutes, 0) === minutes &&
        proposed.blocks
          .filter((v) => v.kind === "break")
          .reduce((a, v) => a + v.minutes, 0) <= 60
      ) {
        blocks = proposed.blocks;
        method = "AI-assisted plan";
      }
    } catch {
      /* The verified study budget remains usable without a provider. */
    }
  }
  const exerciseGoal = e.goals.find(
    (g) => g.period === "DAILY" && g.type === "WORKOUT_MINUTES",
  )?.targetValue;
  const workout =
    e.summary.meanWorkout === null
      ? exerciseGoal
      : Math.min(e.summary.meanWorkout, exerciseGoal ?? e.summary.meanWorkout);
  const workoutMinutes =
    workout === undefined ? null : Math.min(180, Math.round(workout));
  if (workoutMinutes && blocks.length < 16)
    blocks.push({
      label: "Movement",
      kind: "exercise",
      minutes: workoutMinutes,
    });
  return Response.json({
    minutes,
    workoutMinutes,
    blocks,
    method,
    reason:
      minutes === null
        ? "No recent study observations or daily study goal. Choose a duration that fits your day."
        : `Suggested ${minutes} minutes using ${e.summary.matchedPlans >= 3 ? e.summary.matchedPlans + " matched study plans" : e.summary.studyDays + " recorded study days"} and your daily target when available.`,
  });
}
