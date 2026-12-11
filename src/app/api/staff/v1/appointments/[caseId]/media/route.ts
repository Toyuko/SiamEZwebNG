import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { uploadAndCreateDocument } from "@/lib/domain/documents";
import { getConfirmedJob } from "@/data-access/job-intake";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeJob } from "@/lib/staff-api/serializers";

type Ctx = { params: Promise<{ caseId: string }> };

export async function POST(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async (actor) => {
    const { caseId } = await context.params;
    const existing = await prisma.case.findUnique({ where: { id: caseId }, select: { id: true } });
    if (!existing) return fail("Job not found", 404);

    const contentType = request.headers.get("content-type") ?? "";
    let storageKey: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return fail("file is required", 400);
      const doc = await uploadAndCreateDocument({
        file,
        caseId,
        uploadedBy: actor.userId,
        documentType: String(form.get("documentType") ?? "handover"),
      });
      storageKey = doc.storageKey;
    } else {
      const body = await request.json();
      const uri = String(body.uri ?? body.url ?? "").trim();
      if (!uri) return fail("uri or multipart file is required", 400);
      const doc = await prisma.document.create({
        data: {
          caseId,
          name: String(body.name ?? "handover.jpg"),
          storageKey: uri,
          uploadedBy: actor.userId,
          documentType: String(body.documentType ?? "handover"),
          mimeType: body.mimeType ?? "image/jpeg",
        },
      });
      storageKey = doc.storageKey;
    }

    const docs = await prisma.document.findMany({
      where: { caseId, documentType: { in: ["handover", "staff_media"] } },
      select: { storageKey: true },
      orderBy: { createdAt: "desc" },
      take: 40,
    });
    const job = await getConfirmedJob(caseId);
    return ok({
      ...serializeJob(job!),
      mediaUris: docs.map((d) => d.storageKey),
      uploadedUri: storageKey,
    });
  });
}
