import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeInvoice } from "@/lib/staff-api/serializers";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { id } = await context.params;
    const existing = await prisma.invoice.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!existing) return fail("Invoice not found", 404);

    await prisma.invoice.update({
      where: { id },
      data: {
        status: existing.status === "paid" ? "paid" : "unpaid",
        sentAt: new Date(),
      },
    });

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
    return ok(serializeInvoice(row!));
  });
}
