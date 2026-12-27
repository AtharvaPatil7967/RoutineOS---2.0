import type { NextResponse } from "next/server";
type ResponseBody<T> = T extends NextResponse<infer Body> ? Body : never;
export type DashboardData = Exclude<
  ResponseBody<
    Awaited<ReturnType<typeof import("@/app/api/dashboard/route").GET>>
  >,
  { error: string }
>;
export type AnalyticsData = Exclude<
  ResponseBody<
    Awaited<ReturnType<typeof import("@/app/api/analytics/longterm/route").GET>>
  >,
  { error: string }
>;
