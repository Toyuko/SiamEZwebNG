import { NextRequest } from "next/server";
import { ok, staffErrorResponse } from "@/lib/staff-api/http";
import { parseBody, refreshSchema } from "@/lib/staff-api/schemas";
import { rotateStaffRefreshToken } from "@/lib/staff-api/refresh-tokens";
import {
  checkRateLimit,
  clientKeyFromRequest,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

/** Exchanges a refresh token for a new access + refresh token pair. The old one is revoked. */
export async function POST(request: NextRequest) {
  try {
    const rl = checkRateLimit(clientKeyFromRequest(request, "staff-auth-refresh"), 60, 60_000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

    const { refreshToken } = await parseBody(request, refreshSchema);
    return ok(await rotateStaffRefreshToken(refreshToken));
  } catch (error) {
    return staffErrorResponse(error);
  }
}
