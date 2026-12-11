import { NextRequest, NextResponse } from "next/server";
import { requireApiStaff } from "@/lib/auth/requireApiStaff";
import type { ApiUser } from "@/lib/auth/getApiUser";
import { prisma } from "@/lib/db";
import { CustomerChoiceRequiredError, JobIntakeValidationError } from "@/lib/jobs/intake";
import { ok, fail } from "@/lib/api-response";
import { StaffValidationError } from "@/lib/staff-api/schemas";
import { InvoiceTotalsError } from "@/lib/staff-api/money";
import { LicenceBillingBlockedError } from "@/lib/licence-verification/gate";

export { ok, fail };

export type StaffActor = ApiUser & { email: string; name: string | null };

export async function requireStaffActor(request: NextRequest): Promise<StaffActor> {
  const apiUser = await requireApiStaff(request);
  const user = await prisma.user.findUnique({
    where: { id: apiUser.userId },
    select: { id: true, email: true, name: true, role: true, active: true },
  });
  if (!user?.active) throw new Error("Unauthorized");
  return {
    userId: user.id,
    role: user.role,
    email: user.email,
    name: user.name,
  };
}

const NOT_FOUND_MESSAGES = new Set(["Job not found", "Invoice not found", "Customer not found", "Not found"]);

/**
 * Maps thrown errors to responses. Validation and business-rule errors carry a message
 * written for users; anything unexpected is logged and returned as a generic 500.
 */
export function staffErrorResponse(error: unknown) {
  if (error instanceof JobIntakeValidationError || error instanceof StaffValidationError) {
    return NextResponse.json(
      { success: false, error: error.message, fieldErrors: error.fieldErrors },
      { status: 422 },
    );
  }
  if (error instanceof CustomerChoiceRequiredError) {
    // Phone matches an existing customer: the app asks the user, then re-sends with
    // customerChoice ("use_existing" + existingCustomerId, or "create_new").
    return NextResponse.json(
      { success: false, error: error.message, code: "customer_choice_required", candidates: error.candidates },
      { status: 409 },
    );
  }
  if (error instanceof InvoiceTotalsError) return fail(error.message, 422);
  if (error instanceof LicenceBillingBlockedError) return fail(error.message, 409);
  const message = error instanceof Error ? error.message : "";
  if (message === "Unauthorized") return fail(message, 401);
  if (message === "Forbidden") return fail(message, 403);
  if (NOT_FOUND_MESSAGES.has(message)) return fail(message, 404);
  if (message.startsWith("Invalid status transition")) return fail(message, 409);
  console.error("[staff-api]", error);
  return fail("Something went wrong. Please try again.", 500);
}

export async function withStaffApi(
  request: NextRequest,
  handler: (actor: StaffActor) => Promise<NextResponse>,
) {
  try {
    const actor = await requireStaffActor(request);
    return await handler(actor);
  } catch (error) {
    return staffErrorResponse(error);
  }
}
