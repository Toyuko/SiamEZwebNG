import { NextRequest } from "next/server";
import { getConfirmedJob } from "@/data-access/job-intake";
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
