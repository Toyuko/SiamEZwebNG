import { NextRequest, NextResponse } from "next/server";
import { requireApiStaff } from "@/lib/auth/requireApiStaff";
import type { ApiUser } from "@/lib/auth/getApiUser";
import { prisma } from "@/lib/db";
import { JobIntakeValidationError } from "@/lib/jobs/intake";
import { ok, fail } from "@/lib/api-response";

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

export function staffErrorResponse(error: unknown) {
  if (error instanceof JobIntakeValidationError) {
    return NextResponse.json(
      { success: false, error: error.message, fieldErrors: error.fieldErrors },
      { status: 422 },
    );
  }
  const message = error instanceof Error ? error.message : "Request failed";
  if (message === "Unauthorized") return fail(message, 401);
  if (message === "Forbidden") return fail(message, 403);
  if (message === "Job not found" || message === "Invoice not found" || message === "Not found") {
    return fail(message, 404);
  }
  if (message.includes("Invalid") || message.includes("required") || message.includes("Check the")) {
    return fail(message, 422);
  }
  console.error("[staff-api]", error);
  return fail(message, 500);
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
