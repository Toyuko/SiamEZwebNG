import { NextRequest } from "next/server";
import * as bcrypt from "bcryptjs";
import { z } from "zod";
import { getUserByEmail } from "@/data-access/user";
import { ensureFreelancerProfile } from "@/data-access/freelancer";
import { createApiJwtForUser } from "@/lib/auth/api-jwt";
import { ok, fail } from "@/lib/api-response";
import { prisma } from "@/lib/db";
import { sendWelcomeEmail } from "@/lib/email/messages";
import { requestGuestCaseClaim } from "@/lib/auth/guest-case-claim";
import { checkRateLimit, clientKeyFromRequest, rateLimitResponse } from "@/lib/security/rate-limit";
import {
  displayNameFromEmail,
  resolvePublicRegistrationRole,
} from "@/lib/auth/public-registration";

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  name: z.string().trim().max(120).optional(),
  phone: z.string().optional(),
});

export async function POST(request: NextRequest) {
  // Each signup sends emails; cap per-IP volume (spam accounts / email bombing).
  const rl = checkRateLimit(clientKeyFromRequest(request, "auth-register"), 10, 60 * 60 * 1000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse({
      email: body?.email,
      password: body?.password,
      name: body?.name || undefined,
      phone: body?.phone,
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message ?? "Invalid registration payload";
      return fail(firstIssue, 400);
    }

    const email = parsed.data.email.toLowerCase().trim();
    const name = parsed.data.name?.trim() || displayNameFromEmail(email);
    const password = parsed.data.password;
    const role = resolvePublicRegistrationRole(
      typeof body?.accountType === "string" ? body.accountType : null
    );

    const existing = await getUserByEmail(email);
    if (existing) {
      return fail("This email is already registered.", 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = await prisma.user.create({
      data: {
        email,
        name,
        passwordHash,
        role,
        ...(parsed.data.phone?.trim() ? { phone: parsed.data.phone.trim() } : {}),
      },
    });

    // SEC-04: never attach guest bookings before the email owner confirms.
    const pendingGuestBookings = await requestGuestCaseClaim({
      userId: newUser.id,
      email: newUser.email,
      name: newUser.name,
    });

    if (newUser.role === "freelancer") {
      await ensureFreelancerProfile(newUser.id);
    }

    sendWelcomeEmail({
      to: newUser.email,
      name: newUser.name,
      role: newUser.role,
    });

    const token = await createApiJwtForUser({
      id: newUser.id,
      email: newUser.email,
      role: newUser.role,
    });

    return ok({
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
      },
      pendingGuestBookings,
    });
  } catch (e) {
    console.error("[auth/register] failed", e instanceof Error ? e.message : e);
    return fail("Registration failed. Please try again.", 500);
  }
}
