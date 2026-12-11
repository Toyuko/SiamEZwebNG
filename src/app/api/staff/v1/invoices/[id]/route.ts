import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeInvoice } from "@/lib/staff-api/serializers";
import { fromAppInvoiceStatus } from "@/lib/staff-api/status";

type Ctx = { params: Promise<{ id: string }> };

const include = {
  case: {
    select: {
      id: true,
      guestName: true,
      guestPhone: true,
      guestEmail: true,
      user: { select: { name: true, phone: true, email: true } },
    },
  },
} as const;

export async function GET(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { id } = await context.params;
    const row = await prisma.invoice.findUnique({ where: { id }, include });
    if (!row) return fail("Invoice not found", 404);
    return ok(serializeInvoice(row));
  });
}

export async function PATCH(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { id } = await context.params;
    const body = await request.json();
    const existing = await prisma.invoice.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return fail("Invoice not found", 404);

    const data: Record<string, unknown> = {};
    if (body.status) {
      const status = fromAppInvoiceStatus(String(body.status));
      data.status = status;
      if (status === "unpaid") data.sentAt = new Date();
      if (status === "paid") data.paidAt = new Date();
    }

    await prisma.invoice.update({ where: { id }, data });
    const row = await prisma.invoice.findUnique({ where: { id }, include });
    return ok(serializeInvoice(row!));
  });
}
