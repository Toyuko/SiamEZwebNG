import { NextRequest } from "next/server";
import { getApiUser } from "@/lib/auth/getApiUser";
import { assertCanAttachDocumentToCase } from "@/lib/documents/authz";
import { uploadAndCreateDocument } from "@/lib/domain/documents";
import { ok, fail } from "@/lib/api-response";
import { CONTENT_MISMATCH_ERROR, fileContentMatches } from "@/lib/security/magic-bytes";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function statusForUploadError(message: string): number {
  if (message === "Unauthorized") return 401;
  if (message === "Forbidden") return 403;
  if (message === "Case not found") return 404;
  return 500;
}

export async function POST(request: NextRequest) {
  try {
    const { userId, role } = await getApiUser(request);
    const formData = await request.formData();
    const caseIdRaw = String(formData.get("caseId") ?? "").trim();
    const documentType = String(formData.get("documentType") ?? "").trim() || undefined;
    const file = formData.get("file");

    if (!(file instanceof File) || file.size <= 0) {
      return fail("File is required", 400);
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return fail("File too large (max 10 MB)", 400);
    }
    // SEC-06: previously any file type was accepted here (identity documents path).
    if (!(await fileContentMatches(file, "document"))) {
      return fail(CONTENT_MISMATCH_ERROR, 400);
    }

    if (caseIdRaw) {
      await assertCanAttachDocumentToCase(caseIdRaw, userId, role);
    }

    const document = await uploadAndCreateDocument({
      file,
      caseId: caseIdRaw || null,
      uploadedBy: userId,
      documentType,
    });

    return ok(document, 201);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Upload failed";
    const status = statusForUploadError(message);
    if (status === 500) {
      console.error("POST /api/documents/upload error", message);
      return fail("Upload failed. Please try again.", 500);
    }
    return fail(message, status);
  }
}
