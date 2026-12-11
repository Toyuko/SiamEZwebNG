import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { uploadAndCreateDocument } from "@/lib/domain/documents";
import { settleManualInvoicePayment } from "@/lib/payments/manual";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeInvoice } from "@/lib/staff-api/serializers";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async (actor) => {
    const { id } = await context.params;
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      select: { id: true, caseId: true },
    });
    if (!invoice) return fail("Invoice not found", 404);

    const contentType = request.headers.get("content-type") ?? "";
    let slipUri: string | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return fail("file is required", 400);
      const doc = await uploadAndCreateDocument({
        file,
        caseId: invoice.caseId,
        uploadedBy: actor.userId,
        documentType: "transfer_slip",
      });
      slipUri = doc.storageKey;
    } else {
      const body = await request.json();
      const uri = String(body.uri ?? body.url ?? "").trim();
      if (!uri) return fail("uri or multipart file is required", 400);
      const doc = await prisma.document.create({
        data: {
          caseId: invoice.caseId,
          name: String(body.name ?? "transfer-slip.jpg"),
          storageKey: uri,
          uploadedBy: actor.userId,
          documentType: "transfer_slip",
          mimeType: body.mimeType ?? "image/jpeg",
        },
      });
      slipUri = doc.storageKey;
    }

    await settleManualInvoicePayment({ invoiceId: id, method: "bank" });

    const row = await prisma.invoice.findUnique({
      where: { id },
      include: {
        case: {
          select: {
            id: true,
            guestName: true,
            guestPhone: true,
            guestEmail: true,
            user: { select: { name: true, phone: true, email: true } },
          },
        },
      },
    });

    return ok({
      ...serializeInvoice(row!),
      slipUri,
    });
  });
}
