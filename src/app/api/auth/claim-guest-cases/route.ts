import { NextResponse } from "next/server";
import { consumeGuestCaseClaim } from "@/lib/auth/guest-case-claim";
import { checkRateLimit, clientKeyFromRequest } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/claim-guest-cases?token=…&locale=en
 * One-time link from the guest-booking claim email (SEC-04). Redirects to the
 * portal on success, or to login with an error flag.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const locale = url.searchParams.get("locale") === "th" ? "th" : "en";
  const token = url.searchParams.get("token") ?? "";

  const rl = checkRateLimit(clientKeyFromRequest(request, "guest-claim"), 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.redirect(new URL(`/${locale}/login?claim=rate_limited`, url.origin));
  }

  try {
    const result = await consumeGuestCaseClaim(token);
    const target = result.ok
      ? `/${locale}/portal?claimed=${result.linked}`
      : `/${locale}/login?claim=invalid`;
    const res = NextResponse.redirect(new URL(target, url.origin));
    res.headers.set("Cache-Control", "private, no-store");
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  } catch (error) {
    console.error("[claim-guest-cases] failed", error instanceof Error ? error.message : error);
    return NextResponse.redirect(new URL(`/${locale}/login?claim=error`, url.origin));
  }
}
