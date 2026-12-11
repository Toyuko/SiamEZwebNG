import { NextRequest } from "next/server";
import { ok, staffErrorResponse } from "@/lib/staff-api/http";
import { parseBody, refreshSchema } from "@/lib/staff-api/schemas";
import { revokeStaffRefreshToken } from "@/lib/staff-api/refresh-tokens";

/** Sign-out: revokes the refresh token. Always succeeds for a well-formed token. */
export async function POST(request: NextRequest) {
  try {
    const { refreshToken } = await parseBody(request, refreshSchema);
    await revokeStaffRefreshToken(refreshToken);
    return ok({ signedOut: true });
  } catch (error) {
    return staffErrorResponse(error);
  }
}
