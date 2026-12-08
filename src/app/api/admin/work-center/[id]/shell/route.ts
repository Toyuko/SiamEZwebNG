import { NextResponse } from "next/server";
import { getCaseShellAction } from "@/actions/work-center";
import { logAdminTiming } from "@/lib/admin/perf";

export const dynamic = "force-dynamic";

/** Warm the case shell cache. The body stays empty of customer details. */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const started = Date.now();
  try {
    const { id } = await context.params;
    if (!id || id.length > 64) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const shell = await getCaseShellAction(id);
    logAdminTiming("case.shell", started, { hit: shell ? 1 : 0 });
    if (!shell) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const response = NextResponse.json({ ok: true });
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed";
    if (message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[admin/work-center/shell]", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
