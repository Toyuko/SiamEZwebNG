/**
 * OAuth sign-in / account-linking policy (audit 2026-12, finding SEC-03).
 *
 * Google, Facebook and LINE are configured with `allowDangerousEmailAccountLinking`
 * so returning customers can sign in with a social account that matches their
 * email. That convenience is unsafe for privileged accounts: anyone who controls
 * an OAuth identity claiming an admin's email would be linked straight into it.
 *
 * Policy:
 *  - Credentials sign-ins are untouched (handled by `authorize`).
 *  - Google identities with `email_verified === false` are refused.
 *  - Inactive users are refused.
 *  - An identity already linked to the user (same provider) is allowed.
 *  - FIRST-TIME auto-linking into an admin/staff account is refused; staff sign
 *    in with their password (an admin can still link a provider deliberately).
 *  - Everything else (new users, customers, freelancers, companies) is allowed.
 */
import { prisma } from "@/lib/db";
import { isStaffRole } from "@/lib/auth/roles";

type SignInInput = {
  user: { email?: string | null };
  account?: { provider: string; type: string } | null;
  profile?: { email_verified?: unknown } | null;
};

export async function checkOAuthSignIn({ user, account, profile }: SignInInput): Promise<boolean> {
  if (!account || (account.type !== "oauth" && account.type !== "oidc")) return true;

  if (account.provider === "google" && profile?.email_verified === false) return false;

  const email = user.email?.trim().toLowerCase();
  if (!email) return true;

  const existing = await prisma.user.findUnique({
    where: { email },
    select: {
      role: true,
      active: true,
      accounts: { where: { provider: account.provider }, select: { id: true } },
    },
  });

  if (!existing) return true;
  if (!existing.active) return false;
  if (existing.accounts.length > 0) return true;
  if (isStaffRole(existing.role)) return false;
  return true;
}
