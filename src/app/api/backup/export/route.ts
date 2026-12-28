import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

function csvCell(value: string | number) {
  if (typeof value === "number") return String(value);
  const safe = /^\s*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const format = searchParams.get("format") || "json";

    const userId = user.id,
      where = { userId };
    if (format !== "json" && format !== "csv")
      return NextResponse.json(
        { error: "Choose JSON or CSV." },
        { status: 400 },
      );
    if (format === "csv") {
      const routines = await prisma.dailyRoutine.findMany({
        where,
        orderBy: { date: "asc" },
      });
      // Build CSV string
      const headers = [
        "Date",
        "DayOfWeek",
        "Status",
        "StudyHours",
        "StudyMinutes",
        "StudySubject",
        "StudyNotes",
        "TotalSleepHours",
        "NightSleepHours",
        "AfternoonSleepHours",
        "Bedtime",
        "WakeTime",
        "RunDistanceKm",
        "RunDurationMinutes",
        "WorkoutDurationMinutes",
        "WorkoutType",
        "Steps",
        "HobbyCompleted",
        "HobbyType",
        "HobbyDurationMinutes",
        "DailyScore",
        "Notes",
      ];

      const rows = routines.map((r) => [
        r.date,
        r.dayOfWeek || "",
        r.status,
        r.studyHours ?? "",
        r.studyMinutes ?? "",
        r.studySubject ?? "",
        r.studyNotes ?? "",
        r.totalSleepHours ?? "",
        r.nightSleepHours ?? "",
        r.afternoonSleepHours ?? "",
        r.bedtime || "",
        r.wakeTime || "",
        r.runDistanceKm ?? "",
        r.runDurationMinutes ?? "",
        r.workoutDurationMinutes ?? "",
        r.workoutType ?? "",
        r.steps ?? "",
        r.hobbyCompleted ? "YES" : "NO",
        r.hobbyType ?? "",
        r.hobbyDurationMinutes ?? "",
        r.dailyScore ?? "",
        r.notes ?? "",
      ]);

      const csvContent = [
        headers.join(","),
        ...rows.map((row) => row.map(csvCell).join(",")),
      ].join("\n");

      return new NextResponse(csvContent, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="routine-tracker-export-${new Date().toISOString().split("T")[0]}.csv"`,
        },
      });
    }

    const data = await prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT set_config('routineos.owner_id',${userId},true)`;
        return {
          routines: await tx.dailyRoutine.findMany({
            where,
            orderBy: { date: "asc" },
          }),
          plans: await tx.dailyPlan.findMany({ where }),
          goals: await tx.goal.findMany({ where }),
          goalRevisions: await tx.goalRevision.findMany({
            where: { goal: where },
          }),
          templates: await tx.routineTemplate.findMany({ where }),
          habits: await tx.habit.findMany({ where }),
          checks: await tx.habitCheck.findMany({ where: { habit: where } }),
          focus: await tx.focusSession.findMany({ where }),
          settings: await tx.userSettings.findMany({
            where,
            select: {
              theme: true,
              scoringWeights: true,
              interventions: true,
              blockExternal: true,
            },
          }),
          snapshots: await tx.intelligenceSnapshot.findMany({ where }),
          scenarios: await tx.simulationScenario.findMany({ where }),
          proposals: await tx.planProposal.findMany({ where }),
          experiments: await tx.personalExperiment.findMany({ where }),
          memory: await tx.memoryControl.findMany({ where }),
          nodes: await tx.knowledgeNode.findMany({ where }),
          edges: await tx.knowledgeEdge.findMany({ where }),
          learning: await tx.learningRecord.findMany({ where }),
          life: await tx.lifeRecord.findMany({ where }),
          conversations: await tx.aIConversation.findMany({ where }),
          messages: await tx.aIMessage.findMany({
            where: { conversation: where },
            select: {
              id: true,
              conversationId: true,
              role: true,
              content: true,
              copilot: true,
              createdAt: true,
            },
          }),
          calendar: await tx.calendarCommitment.findMany({ where }),
          imports:await tx.historyImport.findMany({where}),
          sync: await tx.syncReceipt.findMany({
            where,
            select: { mutation: true, createdAt: true },
          }),
        };
      },
      { isolationLevel: "RepeatableRead", timeout: 15000 },
    );
    const payload = {
      schema: "routineos.personal/1",
      exportedAt: new Date().toISOString(),
      user: {
        id: userId,
        email: user.email,
        name: user.name,
        createdAt: user.createdAt,
      },
      counts: Object.fromEntries(
        Object.entries(data).map(([k, v]) => [k, v.length]),
      ),
      ...data,
    };
    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="routine-tracker-export-${new Date().toISOString().split("T")[0]}.json"`,
      },
    });
  } catch {
    console.error("GET /api/backup/export error:");
    return NextResponse.json(
      { error: "Failed to export data" },
      { status: 500 },
    );
  }
}
