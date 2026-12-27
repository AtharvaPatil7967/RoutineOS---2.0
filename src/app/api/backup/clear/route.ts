import { isolatedDemo } from "@/lib/demo";
import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req:Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isolatedDemo()||!user.email.endsWith("@demo.routine.invalid")) return NextResponse.json({ error: "Available in demo workspaces only." }, { status: 403 });

    if((await req.json().catch(()=>null))?.confirm!==true)return NextResponse.json({error:'Confirm first.'},{status:400});
    const [deletedRoutines, deletedPlans] = await prisma.$transaction([
      prisma.dailyRoutine.deleteMany({ where: { userId: user.id } }),
      prisma.dailyPlan.deleteMany({ where: { userId: user.id } }),
    ]);

    return NextResponse.json({
      message: "All tracking data successfully cleared for your account.",
      deletedRoutines: deletedRoutines.count,
      deletedPlans: deletedPlans.count,
    });
  } catch {
    console.error("POST /api/backup/clear error:");
    return NextResponse.json({ error: "Failed to clear data" }, { status: 500 });
  }
}
