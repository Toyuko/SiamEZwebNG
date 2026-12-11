import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeInvoice } from "@/lib/staff-api/serializers";
import { toAppAppointmentStatus } from "@/lib/staff-api/status";
import { staffInvoiceInclude } from "@/lib/staff-api/invoices";
import { caseServiceName } from "@/lib/jobs/intake";

type Ctx = { params: Promise<{ id: string }> };

const HISTORY_LIMIT = 50;

/** A customer with their appointment and invoice history (newest first). */
export async function GET(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { id } = await context.params;
    const customer = await prisma.user.findFirst({
      where: { id, role: "customer" },
      select: { id: true, name: true, email: true, phone: true, address: true, preferredLocale: true, createdAt: true },
    });
    if (!customer) return fail("Customer not found", 404);

    const [cases, invoices] = await Promise.all([
      prisma.case.findMany({
        where: { userId: id },
        select: {
          id: true,
          caseNumber: true,
          status: true,
          scheduledAt: true,
          location: true,
          otherServiceName: true,
          service: { select: { name: true } },
        },
        orderBy: [{ scheduledAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
        take: HISTORY_LIMIT,
      }),
      prisma.invoice.findMany({
        where: { OR: [{ userId: id }, { case: { userId: id } }] },
        include: staffInvoiceInclude,
        orderBy: { createdAt: "desc" },
        take: HISTORY_LIMIT,
      }),
    ]);

    return ok({
      ...customer,
      appointments: cases.map((row) => ({
        id: row.id,
        caseNumber: row.caseNumber,
        serviceLabel: caseServiceName(row),
        scheduledAt: row.scheduledAt?.toISOString() ?? null,
        location: row.location ?? "",
        status: toAppAppointmentStatus(row.status),
        caseStatus: row.status,
      })),
      invoices: invoices.map((row) => serializeInvoice(row)),
    });
  });
}
