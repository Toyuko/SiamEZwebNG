import { NextResponse } from "next/server";
import { listWorkCenterAction } from "@/actions/work-center";
import { parseWorkCenterQuery } from "@/lib/admin/work-center";
import { logAdminTiming } from "@/lib/admin/perf";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const started = Date.now();
  try {
    const { searchParams } = new URL(request.url);
    const params = Object.fromEntries(searchParams.entries());
    const query = parseWorkCenterQuery(params);
    const result = await listWorkCenterAction(query);
    const ms = Date.now() - started;
    logAdminTiming("work-center.api", started, {
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
    });
    const response = NextResponse.json(result);
    response.headers.set("Server-Timing", `list;dur=${ms}`);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Work Center failed";
    if (message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[admin/work-center]", error);
    return NextResponse.json({ error: "Work Center failed" }, { status: 500 });
  }
}
