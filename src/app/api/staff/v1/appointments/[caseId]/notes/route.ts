import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getConfirmedJob } from "@/data-access/job-intake";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeJob } from "@/lib/staff-api/serializers";

type Ctx = { params: Promise<{ caseId: string }> };

export async function POST(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async (actor) => {
    const { caseId } = await context.params;
    const body = await request.json();
    const note = String(body.note ?? body.content ?? "").trim();
    if (!note) return fail("note is required", 400);

    const existing = await prisma.case.findUnique({ where: { id: caseId }, select: { id: true } });
    if (!existing) return fail("Job not found", 404);

    await prisma.caseNote.create({
      data: {
        caseId,
        userId: actor.userId,
        content: note,
        isInternal: body.isInternal !== false,
      },
    });

    const job = await getConfirmedJob(caseId);
    return ok(serializeJob(job!));
  });
}
