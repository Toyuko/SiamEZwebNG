import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { settleManualInvoicePayment } from "@/lib/payments/manual";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeInvoice } from "@/lib/staff-api/serializers";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const method = body?.method === "wise" || body?.method === "qr" || body?.method === "cash"
      ? body.method
      : "bank";

    const result = await settleManualInvoicePayment({ invoiceId: id, method });
    if (!result.success) return fail(result.error ?? "Unable to mark paid", 400);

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
    if (!row) return fail("Invoice not found", 404);
    return ok({
      ...serializeInvoice(row),
      paymentId: result.paymentId,
      alreadySettled: result.alreadySettled ?? false,
    });
  });
}
