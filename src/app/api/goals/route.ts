import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { dateKey, dayNumber } from "@/lib/behavior";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const goals = await prisma.goal.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ goals });
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch goals" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json().catch(() => null);
    const { type, period, targetValue, today } = body ?? {};

    if (
      ![
        "STUDY_HOURS",
        "RUN_KM",
        "SLEEP_HOURS",
        "HOBBY_DAYS",
        "WORKOUT_MINUTES",
      ].includes(type) ||
      !["DAILY", "WEEKLY", "MONTHLY"].includes(period) ||
      targetValue === undefined ||
      targetValue === null
    ) {
      return NextResponse.json(
        { error: "Type, period, and targetValue are required." },
        { status: 400 },
      );
    }

    const serverDay = new Date().toISOString().slice(0, 10);
    const date = today ?? serverDay;
    if (
      !dateKey.safeParse(date).success ||
      Math.abs(dayNumber(date) - dayNumber(serverDay)) > 1
    ) {
      return NextResponse.json(
        { error: "Choose your current local date." },
        { status: 400 },
      );
    }
    const val =
      typeof targetValue === "number" ||
      (typeof targetValue === "string" && targetValue.trim())
        ? Number(targetValue)
        : NaN;
    if (!Number.isFinite(val) || val < 0) {
      return NextResponse.json(
        { error: "Target value must be a non-negative number." },
        { status: 400 },
      );
    }

    const key = { userId: user.id, type, period };
    const goal = await prisma.$transaction(
      async (tx) => {
        const where = { userId_type_period: key };
        const previous = await tx.goal.findUnique({
          where,
          include: {
            revisions: { orderBy: { effectiveDate: "desc" }, take: 1 },
          },
        });
        if (
          previous?.revisions[0] &&
          previous.revisions[0].effectiveDate > date
        )
          return null;
        if (previous?.targetValue === val) return previous;

        const next = await tx.goal.upsert({
          where,
          update: { targetValue: val },
          create: { ...key, targetValue: val },
        });
        const legacyDate = previous?.updatedAt.toISOString().slice(0, 10);
        if (
          previous &&
          !previous.revisions.length &&
          legacyDate &&
          legacyDate < date
        ) {
          await tx.goalRevision.create({
            data: {
              goalId: next.id,
              effectiveDate: legacyDate,
              targetValue: previous.targetValue,
            },
          });
        }
        await tx.goalRevision.upsert({
          where: {
            goalId_effectiveDate: { goalId: next.id, effectiveDate: date },
          },
          update: { targetValue: val },
          create: { goalId: next.id, effectiveDate: date, targetValue: val },
        });
        return next;
      },
      { isolationLevel: "Serializable" },
    );
    if (!goal)
      return NextResponse.json(
        { error: "A newer local date is already recorded for this goal." },
        { status: 409 },
      );

    return NextResponse.json({ message: "Goal updated successfully.", goal });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2034", "P2002"].includes(error.code)
    ) {
      return NextResponse.json(
        { error: "The goal changed. Review the latest target and retry." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Failed to update goal" },
      { status: 500 },
    );
  }
}
