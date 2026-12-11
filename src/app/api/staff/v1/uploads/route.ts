import { NextRequest } from "next/server";
import { uploadAndCreateDocument } from "@/lib/domain/documents";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";

/** Multipart upload for handover photos, slips, and receipts. */
export async function POST(request: NextRequest) {
  return withStaffApi(request, async (actor) => {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File) || file.size <= 0) return fail("file is required", 400);

    const caseId = String(form.get("caseId") ?? form.get("appointmentId") ?? "") || null;
    const documentType = String(form.get("documentType") ?? "staff_media");

    const doc = await uploadAndCreateDocument({
      file,
      caseId,
      uploadedBy: actor.userId,
      documentType,
    });

    return ok({
      id: doc.id,
      url: doc.storageKey,
      uri: doc.storageKey,
      name: doc.name,
      documentType: doc.documentType,
      caseId: doc.caseId,
    }, 201);
  });
}
