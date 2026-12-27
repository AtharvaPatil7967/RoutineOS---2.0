import { POST as saveRoutine } from "../route";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

import { getActualStudyHours } from "@/lib/durationUtils";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(req: NextRequest, { params }: RouteParams) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const routine = await prisma.dailyRoutine.findFirst({
      where: { id, userId: user.id },
    });

    if (!routine) {
      return NextResponse.json({ error: "Routine not found" }, { status: 404 });
    }

    return NextResponse.json({ routine });
  } catch {
    return NextResponse.json({ error: "Failed to fetch routine" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: RouteParams) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const existing = await prisma.dailyRoutine.findFirst({
      where: { id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Routine not found" }, { status: 404 });
    }

    const patch=await req.json();
    const data={...existing,...patch,date:existing.date,expectedUpdatedAt:patch.expectedUpdatedAt??existing.updatedAt.toISOString()};
    if (patch.studyDuration===undefined && patch.studyHours===undefined && patch.studyMinutes===undefined &&
        (existing.studyHours!==null || existing.studyMinutes!==null)) {
      data.studyDuration=String(Math.round(getActualStudyHours(existing)*60))+" min";
    }
    if (patch.totalSleepHours===undefined && ["bedtime","wakeTime","nightSleepHours","afternoonSleepHours"].some(k=>k in patch)) data.totalSleepHours=null;
    return saveRoutine(new NextRequest(req.url,{method:"POST",headers:req.headers,body:JSON.stringify(data)}));
  } catch {
    console.error("PUT /api/routines/[id] error:");
    return NextResponse.json({ error: "Failed to update routine" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const existing = await prisma.dailyRoutine.findFirst({
      where: { id, userId: user.id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Routine not found" }, { status: 404 });
    }

    await prisma.dailyRoutine.delete({
      where: { id: existing.id },
    });

    return NextResponse.json({ message: `Routine for ${existing.date} deleted successfully.` });
  } catch {
    return NextResponse.json({ error: "Failed to delete routine" }, { status: 500 });
  }
}
