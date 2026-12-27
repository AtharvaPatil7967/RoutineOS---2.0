import bcrypt from "bcryptjs";
import { TOKEN_COOKIE, verifyToken } from "./session";
export { signToken, verifyToken } from "./session";
export type { TokenPayload } from "./session";
import { cookies } from "next/headers";
import prisma from "./db";

export async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function getCurrentUser() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(TOKEN_COOKIE)?.value;
    if (!token) return null;

    const payload = verifyToken(token);
    if (!payload?.userId) return null;

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
        settings:{select:{scoringWeights:true,theme:true,blockExternal:true}},
      },
    });

    return user?.email === "demo@tracker.local" ? null : user;
  } catch {
    console.error("Account lookup unavailable");
    return null;
  }
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export { TOKEN_COOKIE };
