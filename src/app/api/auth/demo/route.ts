import { isolatedDemo } from "@/lib/demo";
import { rateLimit } from "@/lib/rateLimit";
import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { hashPassword, signToken, TOKEN_COOKIE } from "@/lib/auth";

export async function POST(req: Request) {
  if (!isolatedDemo()) return new NextResponse(null, { status: 404 });
  const limited = rateLimit("auth-demo:" + (req.headers.get("x-vercel-forwarded-for") || "local"), 5, 60000);
  if (limited) return limited;
  try {
    const user = await prisma.user.create({
      data: {
        email: crypto.randomUUID() + "@demo.routine.invalid",
        passwordHash: await hashPassword(crypto.randomUUID()),
        name: "Demo workspace",
      },
    });
    const token = signToken({ userId: user.id, email: user.email });
    const response = NextResponse.json({
      message: "Logged in as Demo User.",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    });

    response.cookies.set({
      name: TOKEN_COOKIE,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60,
      path: "/",
    });

    return response;
  } catch {
    console.error("Demo login error:");
    return NextResponse.json({ error: "Failed to initialize demo session." }, { status: 500 });
  }
}
