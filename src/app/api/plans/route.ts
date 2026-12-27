import { planInput } from "@/lib/input";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const where: Prisma.DailyPlanWhereInput = { userId: user.id };
    if (startDate && endDate) {
      where.date = { gte: startDate, lte: endDate };
    } else if (startDate) {
      where.date = { gte: startDate };
    }

    if (!startDate && endDate) where.date={lte:endDate};
    const plans = await prisma.dailyPlan.findMany({
      where,
      orderBy: { date: "asc" },
    });

    return NextResponse.json({ plans });
  } catch {
    return NextResponse.json({ error: "Failed to fetch plans" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(()=>null);
    if (!planInput.safeParse(body).success) return NextResponse.json({error:"Check the date, activity values, and durations."},{status:400});
    const {
      date,
      plannedStudyHours,
      plannedRunKm,
      plannedWorkoutMinutes,
      plannedSleepHours,
      plannedHobby,
      notes,
      customFields,
    } = body;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Valid date in YYYY-MM-DD format is required." }, { status: 400 });
    }

    const planData = {
      plannedStudyHours: plannedStudyHours !== undefined && plannedStudyHours !== null && plannedStudyHours !== "" ? Number(plannedStudyHours) : null,
      plannedRunKm: plannedRunKm !== undefined && plannedRunKm !== null && plannedRunKm !== "" ? Number(plannedRunKm) : null,
      plannedWorkoutMinutes: plannedWorkoutMinutes !== undefined && plannedWorkoutMinutes !== null && plannedWorkoutMinutes !== "" ? Number(plannedWorkoutMinutes) : null,
      plannedSleepHours: plannedSleepHours !== undefined && plannedSleepHours !== null && plannedSleepHours !== "" ? Number(plannedSleepHours) : null,
      plannedHobby: Boolean(plannedHobby),
      notes: notes?.trim() || null,
      customFields: customFields != null && typeof customFields === "object" ? JSON.stringify(customFields) : customFields || null,
    };

    const ownerDate = { userId: user.id, date };
    const revision = body.expectedUpdatedAt;
    const plan = await prisma.$transaction(async (tx) => {
      if (!revision) return tx.dailyPlan.create({ data: { ...ownerDate, ...planData } });
      const updated = await tx.dailyPlan.updateMany({
        where: { ...ownerDate, updatedAt: new Date(revision) }, data: planData,
      });
      if (!updated.count) return null;
      return tx.dailyPlan.findUniqueOrThrow({ where: { userId_date: ownerDate } });
    });
    if (!plan) return NextResponse.json({ error: "This day changed. Reopen its latest entry before saving." }, { status: 409 });

    return NextResponse.json({ message: "Plan saved successfully.", plan });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ error: "An entry already exists. Open it in Calendar to review and edit." }, { status: 409 });
    return NextResponse.json({ error: "Failed to save plan" }, { status: 500 });
  }
}
