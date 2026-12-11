import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeInvoice } from "@/lib/staff-api/serializers";
import { loadStaffInvoice } from "@/lib/staff-api/invoices";

type Ctx = { params: Promise<{ id: string }> };

/** Marks the invoice as sent (status `unpaid`, `sentAt` now), as the admin does. Paid stays paid. */
export async function POST(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { id } = await context.params;
    const existing = await prisma.invoice.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!existing) return fail("Invoice not found", 404);

    await prisma.invoice.update({
      where: { id },
      data: {
        status: existing.status === "paid" || existing.status === "pending_verification" ? existing.status : "unpaid",
        sentAt: new Date(),
      },
    });

    const row = await loadStaffInvoice(id);
    return ok(serializeInvoice(row!));
  });
}
