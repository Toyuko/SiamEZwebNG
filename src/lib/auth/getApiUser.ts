import { NextRequest } from "next/server";
import { verifyApiJwt } from "@/lib/auth/api-jwt";
import { prisma } from "@/lib/db";

export type ApiUser = {
  userId: string;
  role: string;
};

/**
 * Verify a Bearer JWT, normalising bad/expired tokens to "Unauthorized" so
 * routes answer 401 (not 500) and the mobile app knows to re-authenticate.
 * A missing server secret is a configuration error and stays a 500.
 */
export async function verifyBearerTokenOrUnauthorized(token: string) {
  try {
    return await verifyApiJwt(token);
  } catch (e) {
    if (e instanceof Error && e.message === "Missing API_JWT_SECRET") throw e;
    throw new Error("Unauthorized");
  }
}

async function loadActiveApiUser(userId: string): Promise<ApiUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, active: true, role: true },
  });
  if (!user || !user.active) {
    throw new Error("Unauthorized");
  }
  return { userId: user.id, role: user.role };
}

/**
 * Resolve the Bearer-JWT user for an API request.
 *
 * SECURITY: never trust an `x-api-user-id` request header here. Middleware only
 * sets it for a few path prefixes; on every other `/api/*` path a client could
 * send it directly and impersonate any user (audit 2026-12, finding SEC-01).
 * HMAC verification is cheap, so always verify the token itself.
 */
export async function getApiUser(request: NextRequest): Promise<ApiUser> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    throw new Error("Unauthorized");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new Error("Unauthorized");
  }

  const payload = await verifyBearerTokenOrUnauthorized(token);
  return loadActiveApiUser(payload.userId);
}
