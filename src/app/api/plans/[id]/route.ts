import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const plan = await prisma.dailyPlan.findFirst({
      where: { id, userId: user.id },
    });

    if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 });

    await prisma.dailyPlan.delete({ where: { id: plan.id } });
    return NextResponse.json({ message: "Plan deleted." });
  } catch {
    return NextResponse.json({ error: "Failed to delete plan" }, { status: 500 });
  }
}
