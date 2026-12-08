import { NextResponse } from "next/server";
import { searchAdmin } from "@/lib/admin/search";

export async function GET(request: Request) {
  const started = Date.now();
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") ?? "";
    if (q.trim().length < 2) {
      return NextResponse.json({ groups: [] });
    }

    const groups = await searchAdmin(q);
    const ms = Date.now() - started;
    const response = NextResponse.json({ groups });
    response.headers.set("Server-Timing", `search;dur=${ms}`);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Search failed";
    if (message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("[admin/search]", error);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
