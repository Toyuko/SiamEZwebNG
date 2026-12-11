import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getConfirmedJob } from "@/data-access/job-intake";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeJob } from "@/lib/staff-api/serializers";

type Ctx = { params: Promise<{ caseId: string }> };

export async function PATCH(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { caseId } = await context.params;
    const body = await request.json();
    const progress = body.checklistProgress;
    if (!progress || typeof progress !== "object") {
      return fail("checklistProgress object is required", 400);
    }

    const existing = await prisma.case.findUnique({
      where: { id: caseId },
      select: { id: true, formData: true },
    });
    if (!existing) return fail("Job not found", 404);

    const prev = (existing.formData as Record<string, unknown> | null) ?? {};
    await prisma.case.update({
      where: { id: caseId },
      data: {
        formData: {
          ...prev,
          staffChecklistProgress: progress,
        } as Prisma.InputJsonValue,
      },
    });

    const job = await getConfirmedJob(caseId);
    return ok({
      ...serializeJob(job!),
      checklistProgress: progress,
    });
  });
}
