import jwt from "jsonwebtoken";

export const TOKEN_COOKIE = "routine_auth_token";
export interface TokenPayload {
  userId: string;
  email: string;
}

function signingSecret() {
  const secret = process.env.JWT_SECRET;
  if (
    !secret ||
    secret.length < 32 ||
    secret === process.env.ROUTINEOS_COMPUTE_TOKEN
  )
    throw Error("Invalid signing configuration");
  return secret;
}
const options = { issuer: "routineos", audience: "routineos-web" };
export function signToken(payload: TokenPayload) {
  return jwt.sign(payload, signingSecret(), {
    ...options,
    algorithm: "HS256",
    expiresIn: "30d",
  });
}
export function verifyToken(token: string): TokenPayload | null {
  try {
    const value = jwt.verify(token, signingSecret(), {
      ...options,
      algorithms: ["HS256"],
      maxAge: "30d",
    });
    if (
      typeof value === "string" ||
      !value.exp ||
      typeof value.userId !== "string" ||
      !value.userId ||
      typeof value.email !== "string"
    )
      return null;
    return { userId: value.userId, email: value.email };
  } catch {
    return null;
  }
}
