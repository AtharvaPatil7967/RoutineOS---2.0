import { rateLimit } from "@/lib/rateLimit";
import { NextRequest, NextResponse } from "next/server";
import { withLogin } from "@/lib/db";
import { comparePassword, signToken, TOKEN_COOKIE } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const limited = rateLimit("auth-login:" + (req.headers.get("x-vercel-forwarded-for") || "local"), 12, 60000);
  if (limited) return limited;
  try {
    const { email, password } = await req.json();

    if (typeof email !== "string" || !email.trim() || email.length > 254 || typeof password !== "string" || !password || password.length > 1024) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await withLogin(normalizedEmail, tx => tx.user.findUnique({
      where: { email: normalizedEmail },
    }));

    if (!user || normalizedEmail === "demo@tracker.local" || normalizedEmail.endsWith("@demo.routine.invalid")) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    const token = signToken({ userId: user.id, email: user.email });

    const response = NextResponse.json({
      message: "Logged in successfully.",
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
    console.error("Login error:");
    return NextResponse.json({ error: "Internal server error during login." }, { status: 500 });
  }
}
