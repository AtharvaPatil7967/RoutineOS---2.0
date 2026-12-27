import { rateLimit } from "@/lib/rateLimit";
import { NextRequest, NextResponse } from "next/server";
import { withLogin } from "@/lib/db";
import { hashPassword, signToken, TOKEN_COOKIE } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const limited = rateLimit("auth-register:" + (req.headers.get("x-vercel-forwarded-for") || "local"), 5, 60000);
  if (limited) return limited;
  try {
    const { email, password, name } = await req.json();

    if (typeof email !== "string" || !email.trim() || email.length > 254 || typeof password !== "string" || !password || Buffer.byteLength(password)>72) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters long." }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.endsWith("@demo.routine.invalid") || (name != null && (typeof name !== "string" || name.length > 120))) {
      return NextResponse.json({ error: "Check your name and email address." }, { status: 400 });
    }
    const existingUser = await withLogin(normalizedEmail, tx => tx.user.findUnique({
      where: { email: normalizedEmail },
    }));

    if (existingUser) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const passwordHash = await hashPassword(password);
    const user = await withLogin(normalizedEmail, tx => tx.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        name: name?.trim() || normalizedEmail.split("@")[0],
        settings: {
          create: {
            theme: "dark",
          },
        },
      },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
      },
    }));

    const token = signToken({ userId: user.id, email: user.email });

    const response = NextResponse.json({
      message: "Account created successfully.",
      user,
    });

    response.cookies.set({
      name: TOKEN_COOKIE,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 24 * 60 * 60, // 30 days
      path: "/",
    });

    return response;
  } catch {
    console.error("Registration error:");
    return NextResponse.json({ error: "Internal server error during registration." }, { status: 500 });
  }
}
