import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { createApiJwtForUser } from "@/lib/auth/api-jwt";
import { isStaffRole } from "@/lib/auth/roles";

/** Staff access tokens are short-lived; the app renews them with the refresh token. */
export const STAFF_ACCESS_TTL_SECONDS = 60 * 60;
export const STAFF_REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type StaffSessionUser = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  role: string;
};

export type StaffSession = {
  accessToken: string;
  /** Same as accessToken; kept for clients written against the first version. */
  token: string;
  refreshToken: string;
  expiresIn: number;
  user: StaffSessionUser;
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Issues a new access token and a new stored refresh token for an active staff user. */
export async function issueStaffSession(user: StaffSessionUser, now = new Date()): Promise<StaffSession> {
  const refreshToken = randomBytes(32).toString("base64url");
  await prisma.staffRefreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(now.getTime() + STAFF_REFRESH_TTL_MS),
    },
  });
  const accessToken = await createApiJwtForUser(user, { ttlSeconds: STAFF_ACCESS_TTL_SECONDS });
  return { accessToken, token: accessToken, refreshToken, expiresIn: STAFF_ACCESS_TTL_SECONDS, user };
}

/**
 * Exchanges a refresh token for a new session and revokes the old token (rotation).
 * Presenting a token that was already used revokes every token for that user, because
 * it means a copy of the token is in someone else's hands.
 * Throws "Unauthorized" for any token that cannot be used.
 */
export async function rotateStaffRefreshToken(refreshToken: string, now = new Date()): Promise<StaffSession> {
  const row = await prisma.staffRefreshToken.findUnique({
    where: { tokenHash: hashToken(refreshToken) },
    include: { user: { select: { id: true, email: true, name: true, phone: true, role: true, active: true } } },
  });
  if (!row) throw new Error("Unauthorized");
  if (row.revokedAt) {
    await prisma.staffRefreshToken.updateMany({
      where: { userId: row.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    throw new Error("Unauthorized");
  }
  if (row.expiresAt <= now || !row.user.active || !isStaffRole(row.user.role)) {
    throw new Error("Unauthorized");
  }
  // Conditional update so two simultaneous refreshes cannot both succeed.
  const claimed = await prisma.staffRefreshToken.updateMany({
    where: { id: row.id, revokedAt: null },
    data: { revokedAt: now },
  });
  if (claimed.count !== 1) throw new Error("Unauthorized");
  const { active: _active, ...user } = row.user;
  void _active;
  return issueStaffSession(user, now);
}

/** Sign-out: revokes the given refresh token. Unknown tokens are ignored. */
export async function revokeStaffRefreshToken(refreshToken: string, now = new Date()): Promise<void> {
  await prisma.staffRefreshToken.updateMany({
    where: { tokenHash: hashToken(refreshToken), revokedAt: null },
    data: { revokedAt: now },
  });
}
