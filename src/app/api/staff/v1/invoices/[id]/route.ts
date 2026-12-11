import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { settleManualInvoicePayment } from "@/lib/payments/manual";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeInvoice, satangToThb } from "@/lib/staff-api/serializers";
import { invoiceUpdateSchema, parseBody } from "@/lib/staff-api/schemas";
import { thbToSatang } from "@/lib/staff-api/money";
import { dueDateFromBangkokDay, loadStaffInvoice, totalsFromThb } from "@/lib/staff-api/invoices";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { id } = await context.params;
    const row = await loadStaffInvoice(id);
    if (!row) return fail("Invoice not found", 404);
    return ok(serializeInvoice(row));
  });
}

type StoredItem = { description?: unknown; quantity?: unknown; unitAmountSatang?: unknown };

/**
 * Edit an unpaid invoice. Amounts are recomputed on the server. `status`: "draft" or
 * "sent"; "paid" records a manual payment exactly like POST /:id/mark-paid.
 */
export async function PATCH(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { id } = await context.params;
    const body = await parseBody(request, invoiceUpdateSchema);
    const existing = await prisma.invoice.findUnique({
      where: { id },
      include: { payments: { where: { status: "approved" }, select: { id: true } } },
    });
    if (!existing) return fail("Invoice not found", 404);

    const locked = existing.status === "paid" || existing.payments.length > 0;
    const touchesAmounts =
      body.lineItems !== undefined ||
      body.discountThb !== undefined ||
      body.vatEnabled !== undefined ||
      body.depositThb !== undefined;
    if (locked && (touchesAmounts || body.status === "draft")) {
      return fail("This invoice already has a payment and can't be changed", 409);
    }

    const data: Record<string, unknown> = {};
    if (touchesAmounts) {
      const storedItems = (Array.isArray(existing.lineItems) ? existing.lineItems : []) as StoredItem[];
      const totals = totalsFromThb({
        lineItems:
          body.lineItems ??
          storedItems.map((item) => ({
            description: String(item.description ?? "Service"),
            quantity: Number(item.quantity ?? 1),
            unitAmountThb: satangToThb(Number(item.unitAmountSatang ?? 0)),
          })),
        discountThb: body.discountThb ?? satangToThb(existing.discountAmount),
        vatEnabled: body.vatEnabled ?? existing.vatAmount > 0,
      });
      const depositSatang =
        body.depositThb === undefined
          ? existing.depositAmount
          : body.depositThb === null
            ? null
            : thbToSatang(body.depositThb);
      if (depositSatang != null && depositSatang > totals.totalSatang) {
        return fail("Deposit cannot exceed the total", 422);
      }
      Object.assign(data, {
        lineItems: totals.lineItems,
        amount: totals.totalSatang,
        discountAmount: totals.discountSatang,
        vatAmount: totals.vatSatang,
        depositAmount: depositSatang,
      });
    }
    if (body.dueDate !== undefined) data.dueDate = dueDateFromBangkokDay(body.dueDate);
    if (body.notes !== undefined) data.clientAddress = body.notes;
    if (body.status === "draft") data.status = "draft";
    if (body.status === "sent" && existing.status !== "paid") {
      data.status = "unpaid";
      data.sentAt = new Date();
    }

    if (Object.keys(data).length > 0) await prisma.invoice.update({ where: { id }, data });

    if (body.status === "paid" && existing.status !== "paid") {
      const result = await settleManualInvoicePayment({ invoiceId: id, method: "bank" });
      if (!result.success) return fail(result.error ?? "Unable to mark paid", 409);
    }

    const row = await loadStaffInvoice(id);
    return ok(serializeInvoice(row!));
  });
}
