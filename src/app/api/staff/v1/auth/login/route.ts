import { NextRequest } from "next/server";
import * as bcrypt from "bcryptjs";
import { getUserByEmail } from "@/data-access/user";
import { createApiJwtForUser } from "@/lib/auth/api-jwt";
import { isStaffRole } from "@/lib/auth/roles";
import { ok, fail } from "@/lib/staff-api/http";
import {
  checkRateLimit,
  clientKeyFromRequest,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

/** Staff-only login for the mobile app. Rejects inactive / non-staff users. */
export async function POST(request: NextRequest) {
  try {
    const rl = checkRateLimit(clientKeyFromRequest(request, "staff-auth-login"), 20, 60_000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

    const body = await request.json();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "");
    if (!email || !password) return fail("Email and password are required", 400);

    const user = await getUserByEmail(email);
    if (!user?.passwordHash) return fail("Invalid credentials", 401);

    const passwordOk = await bcrypt.compare(password, user.passwordHash);
    if (!passwordOk) return fail("Invalid credentials", 401);
    if (!user.active) return fail("Account inactive", 403);
    if (!isStaffRole(user.role)) return fail("Staff access required", 403);

    const token = await createApiJwtForUser({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    return ok({
      token,
      accessToken: token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Login failed", 500);
  }
}
