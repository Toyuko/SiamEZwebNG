import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeInvoice } from "@/lib/staff-api/serializers";
import { invoiceCreateSchema, parseBody } from "@/lib/staff-api/schemas";
import { thbToSatang } from "@/lib/staff-api/money";
import {
  createNumberedDraftInvoice,
  dueDateFromBangkokDay,
  invoicePaymentMethod,
  loadStaffInvoice,
  staffInvoiceInclude,
  totalsFromThb,
} from "@/lib/staff-api/invoices";

const LIST_LIMIT = 100;

/** ?status=all|draft|sent|paid|overdue &q=number or customer name */
export async function GET(request: NextRequest) {
  return withStaffApi(request, async () => {
    const { searchParams } = request.nextUrl;
    const status = searchParams.get("status") ?? "all";
    const q = searchParams.get("q")?.trim().slice(0, 100);
    const now = new Date();

    const where: Prisma.InvoiceWhereInput = {};
    if (status === "draft") where.status = { in: ["draft", "rejected"] };
    else if (status === "paid") where.status = "paid";
    else if (status === "sent") {
      where.OR = [
        { status: "pending_verification" },
        { status: "unpaid", OR: [{ dueDate: null }, { dueDate: { gte: now } }] },
      ];
    } else if (status === "overdue") {
      where.status = "unpaid";
      where.dueDate = { lt: now };
    } else if (status !== "all") {
      return fail("Unknown status filter", 400);
    }
    if (q) {
      const search: Prisma.InvoiceWhereInput[] = [
        { invoiceNumber: { contains: q, mode: "insensitive" } },
        { case: { guestName: { contains: q, mode: "insensitive" } } },
        { case: { user: { name: { contains: q, mode: "insensitive" } } } },
        { case: { user: { email: { contains: q, mode: "insensitive" } } } },
      ];
      where.AND = [{ OR: search }];
    }

    const rows = await prisma.invoice.findMany({
      where,
      include: staffInvoiceInclude,
      orderBy: { createdAt: "desc" },
      take: LIST_LIMIT,
    });
    return ok(rows.map((row) => serializeInvoice(row)));
  });
}

/**
 * New draft invoice on an appointment. Totals (discount, VAT 7%) are computed here; the
 * number is allocated from the same INV-YYYY-NNNNN sequence as the admin.
 */
export async function POST(request: NextRequest) {
  return withStaffApi(request, async () => {
    const body = await parseBody(request, invoiceCreateSchema);
    const caseId = (body.appointmentId ?? body.caseId)!;

    const caseRecord = await prisma.case.findUnique({
      where: { id: caseId },
      select: { id: true, userId: true },
    });
    if (!caseRecord) return fail("Job not found", 404);

    const totals = totalsFromThb(body);
    const depositSatang = body.depositThb != null ? thbToSatang(body.depositThb) : null;
    if (depositSatang != null && depositSatang > totals.totalSatang) {
      return fail("Deposit cannot exceed the total", 422);
    }

    const created = await createNumberedDraftInvoice({
      caseId,
      userId: caseRecord.userId,
      totals,
      depositSatang,
      dueDate: dueDateFromBangkokDay(body.dueDate),
      paymentMethod: invoicePaymentMethod(body.paymentMethods),
      notes: body.notes ?? null,
    });

    const row = await loadStaffInvoice(created.id);
    return ok(serializeInvoice(row!), 201);
  });
}
