import { NextRequest, NextResponse } from "next/server";
export function proxy(req: NextRequest) {
  if (
    req.nextUrl.pathname === "/design-system" &&
    process.env.NODE_ENV !== "development"
  ) {
    return new NextResponse(null, { status: 404 });
  }
  const origin = req.headers.get("origin");
  const expected = req.nextUrl.protocol + "//" + req.headers.get("host");
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    (req.headers.get("sec-fetch-site") === "cross-site" ||
      (origin && origin !== expected))
  ) {
    return NextResponse.json(
      { error: "Use the same RoutineOS origin." },
      { status: 403 },
    );
  }
  if (
    !req.nextUrl.pathname.startsWith("/api/") &&
    !req.cookies.has("routine_auth_token")
  ) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  const headers = new Headers(req.headers);
  const id = crypto.randomUUID();
  headers.set("x-request-id", id);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("x-request-id", id);
  const coachStream =
    req.method === "POST" && req.nextUrl.pathname === "/api/assistant";
  res.headers.set(
    "Cache-Control",
    coachStream ? "private, no-store, no-transform" : "private, no-store",
  );
  return res;
}
export const config = {
  matcher: [
    "/api/:path*",
    "/design-system",
    "/dashboard",
    "/digital-twin",
    "/simulation",
    "/experiments",
    "/memory",
    "/calendar",
    "/journal",
    "/daily-log",
    "/goals",
    "/analytics",
    "/weekly-analysis",
    "/monthly-review",
    "/settings",
    "/assistant",
    "/focus",
    "/habits",
    "/planner",
  ],
};
