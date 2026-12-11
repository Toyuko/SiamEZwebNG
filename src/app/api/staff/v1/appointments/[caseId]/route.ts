import { NextRequest } from "next/server";
import { getConfirmedJob, updateConfirmedJob } from "@/data-access/job-intake";
import { jobFormValuesFromRecord } from "@/lib/jobs/intake";
import { appointmentUpdateSchema, parseBody } from "@/lib/staff-api/schemas";
import { bangkokScheduleParts } from "@/lib/staff-api/schedule";
import { prisma } from "@/lib/db";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeJob } from "@/lib/staff-api/serializers";

type Ctx = { params: Promise<{ caseId: string }> };

export async function GET(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { caseId } = await context.params;
    const job = await getConfirmedJob(caseId);
    if (!job) return fail("Job not found", 404);

    const [caseRow, docs, notes] = await Promise.all([
      prisma.case.findUnique({
        where: { id: caseId },
        select: { formData: true },
      }),
      prisma.document.findMany({
        where: {
          caseId,
          documentType: { in: ["handover", "staff_media", "transfer_slip", "expense_receipt"] },
        },
        select: { storageKey: true, documentType: true, createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.caseNote.findMany({
        where: { caseId },
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
          id: true,
          content: true,
          createdAt: true,
          isInternal: true,
          user: { select: { name: true, email: true } },
        },
      }),
    ]);

    const formData = (caseRow?.formData as Record<string, unknown> | null) ?? {};
    const checklistProgress =
      (formData.staffChecklistProgress as Record<string, boolean> | undefined) ?? {};

    const serialized = serializeJob(job);
    return ok({
      ...serialized,
      checklistProgress,
      // The job description on its own (`notes` below keeps the first version's joined feed).
      description: job.jobDescription ?? null,
      mediaUris: docs.map((d) => d.storageKey),
      notes:
        notes
          .map((n) => `• [${n.createdAt.toISOString().slice(11, 16)}] ${n.content}`)
          .join("\n") || job.jobDescription || undefined,
      noteFeed: notes.map((n) => ({
        id: n.id,
        content: n.content,
        createdAt: n.createdAt.toISOString(),
        author: n.user?.name ?? n.user?.email ?? "Staff",
        isInternal: n.isInternal,
      })),
    });
  });
}

/**
 * Edit an appointment through the admin's own update path (updateConfirmedJob). Fields
 * left out keep their current values. Rescheduling with the double-booking check goes
 * through POST /appointments/:caseId/reschedule instead.
 */
export async function PATCH(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async (actor) => {
    const { caseId } = await context.params;
    const body = await parseBody(request, appointmentUpdateSchema);
    const current = await getConfirmedJob(caseId);
    if (!current) return fail("Job not found", 404);

    const base = jobFormValuesFromRecord(current);
    const hasSchedule =
      body.scheduledAt !== undefined || body.scheduledDate !== undefined || body.timeTbd !== undefined;
    const schedule = hasSchedule
      ? bangkokScheduleParts({
          scheduledAt: body.scheduledAt,
          scheduledDate: body.scheduledDate ?? base.scheduledDate,
          scheduledTime: body.scheduledTime ?? base.scheduledTime,
          timeTbd: body.timeTbd ?? base.timeTbd,
        })
      : { scheduledDate: base.scheduledDate, scheduledTime: base.scheduledTime, timeTbd: base.timeTbd };
    const pick = <T,>(value: T | undefined, fallback: T): T => (value !== undefined ? value : fallback);

    const job = await updateConfirmedJob({ id: actor.userId, email: actor.email }, caseId, {
      customerName: body.clientName ?? base.customerName,
      customerEmail: body.email ?? base.customerEmail,
      customerPhone: pick<string | null>(body.phone, base.customerPhone),
      leadSource: base.leadSource || "other",
      leadSourceDetail: body.lineId ? `LINE: ${body.lineId}` : base.leadSourceDetail,
      closedByStaffId: base.closedByStaffId || actor.userId,
      assignedStaffId: pick<string | null>(body.assignedStaffId, base.assignedStaffId),
      ...schedule,
      serviceId: pick<string | null>(body.serviceId, base.serviceId),
      otherServiceName: pick<string | null>(body.otherServiceName, base.otherServiceName),
      jobDescription: pick<string | null>(body.notes, base.jobDescription),
      totalPrice: body.totalThb ?? base.totalPrice,
      depositAmount: pick<string | number | null>(body.depositThb, base.depositAmount),
      location: pick<string | null>(body.location, base.location),
      province: pick<string | null>(body.province, base.province),
      documentsRequired: base.documents,
      createReceipt: base.createReceipt,
      showOnCalendar: base.showOnCalendar,
    });
    return ok(serializeJob(job));
  });
}
