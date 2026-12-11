import { NextRequest } from "next/server";
import * as bcrypt from "bcryptjs";
import { getUserByEmail } from "@/data-access/user";
import { isStaffRole } from "@/lib/auth/roles";
import { ok, fail, staffErrorResponse } from "@/lib/staff-api/http";
import { loginSchema, parseBody } from "@/lib/staff-api/schemas";
import { issueStaffSession } from "@/lib/staff-api/refresh-tokens";
import {
  checkRateLimit,
  clientKeyFromRequest,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

/**
 * Staff-only login for the mobile app. Rejects inactive and non-staff users.
 * Returns a 1-hour access token plus a 30-day rotating refresh token.
 */
export async function POST(request: NextRequest) {
  try {
    const rl = checkRateLimit(clientKeyFromRequest(request, "staff-auth-login"), 20, 60_000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

    const { email, password } = await parseBody(request, loginSchema);

    const user = await getUserByEmail(email);
    if (!user?.passwordHash) return fail("Invalid credentials", 401);

    const passwordOk = await bcrypt.compare(password, user.passwordHash);
    if (!passwordOk) return fail("Invalid credentials", 401);
    if (!user.active) return fail("Account inactive", 403);
    if (!isStaffRole(user.role)) return fail("Staff access required", 403);

    const session = await issueStaffSession({
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role,
    });
    return ok(session);
  } catch (error) {
    return staffErrorResponse(error);
  }
}
