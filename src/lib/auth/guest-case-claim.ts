/**
 * Guest booking claim (audit 2026-12, finding SEC-04).
 *
 * Guests can book without an account; their Case rows carry `guestEmail`.
 * Previously, registering with that email instantly moved every matching guest
 * booking (and its uploaded passports / licences) into the new account and wiped
 * the guest's checkout token. Registration does not verify email ownership, so
 * anyone could register with a customer's address and take over their bookings.
 *
 * Now registration only *offers* the claim: we email a one-time link to the
 * address. Following it proves ownership, links the bookings, and records
 * `emailVerified`. The token is stored hashed and bound to the user id.
 */
import { createHash, randomBytes } from "crypto";
import { prisma } from "@/lib/db";
import { linkGuestCasesToUser } from "@/data-access/case";
import { getAppBaseUrl } from "@/lib/email/config";
import { sendGuestBookingClaimEmail } from "@/lib/email/messages";

const IDENTIFIER_PREFIX = "guest-claim:";
export const GUEST_CLAIM_TTL_MS = 72 * 60 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function countPendingGuestCases(email: string): Promise<number> {
  return prisma.case.count({
    where: { isGuest: true, guestEmail: email.toLowerCase().trim() },
  });
}

/**
 * If guest bookings exist for this email, email the owner a claim link.
 * Returns how many bookings are waiting to be claimed (0 = nothing sent).
 */
export async function requestGuestCaseClaim(input: {
  userId: string;
  email: string;
  name: string | null;
  locale?: "en" | "th";
}): Promise<number> {
  const pending = await countPendingGuestCases(input.email);
  if (pending === 0) return 0;

  const rawToken = randomBytes(32).toString("hex");
  const identifier = `${IDENTIFIER_PREFIX}${input.userId}`;
  await prisma.verificationToken.deleteMany({ where: { identifier } });
  await prisma.verificationToken.create({
    data: {
      identifier,
      token: hashToken(rawToken),
      expires: new Date(Date.now() + GUEST_CLAIM_TTL_MS),
    },
  });

  const locale = input.locale ?? "en";
  const claimUrl = `${getAppBaseUrl()}/api/auth/claim-guest-cases?token=${encodeURIComponent(rawToken)}&locale=${locale}`;
  sendGuestBookingClaimEmail({ to: input.email, name: input.name, claimUrl, count: pending });
  return pending;
}

export type GuestClaimResult = { ok: true; linked: number } | { ok: false; error: "invalid_or_expired" };

/** Consume a claim token: link the guest bookings to the token's user. */
export async function consumeGuestCaseClaim(rawToken: string): Promise<GuestClaimResult> {
  if (!/^[a-f0-9]{64}$/.test(rawToken)) return { ok: false, error: "invalid_or_expired" };

  const record = await prisma.verificationToken.findFirst({
    where: {
      token: hashToken(rawToken),
      identifier: { startsWith: IDENTIFIER_PREFIX },
      expires: { gt: new Date() },
    },
  });
  if (!record) return { ok: false, error: "invalid_or_expired" };

  // Single use, whatever happens next.
  await prisma.verificationToken.deleteMany({ where: { identifier: record.identifier } });

  const userId = record.identifier.slice(IDENTIFIER_PREFIX.length);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, active: true },
  });
  if (!user?.active) return { ok: false, error: "invalid_or_expired" };

  const linked = await countPendingGuestCases(user.email);
  await linkGuestCasesToUser(user.email, user.id);
  await prisma.user.update({ where: { id: user.id }, data: { emailVerified: new Date() } });
  return { ok: true, linked };
}
