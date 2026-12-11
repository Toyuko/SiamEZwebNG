import { NextRequest } from "next/server";
import { settleManualInvoicePayment } from "@/lib/payments/manual";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeInvoice } from "@/lib/staff-api/serializers";
import { markPaidSchema, parseBody } from "@/lib/staff-api/schemas";
import { loadStaffInvoice } from "@/lib/staff-api/invoices";

type Ctx = { params: Promise<{ id: string }> };

/** Records a manual payment for the outstanding amount (Payment row + receipt), like the admin. */
export async function POST(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { id } = await context.params;
    const { method } = await parseBody(request, markPaidSchema);

    const result = await settleManualInvoicePayment({ invoiceId: id, method });
    if (!result.success) {
      return fail(result.error ?? "Unable to mark paid", result.error === "Invoice not found" ? 404 : 409);
    }

    const row = await loadStaffInvoice(id);
    if (!row) return fail("Invoice not found", 404);
    return ok({
      ...serializeInvoice(row),
      paymentId: result.paymentId,
      alreadySettled: result.alreadySettled ?? false,
    });
  });
}
