import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { createInvoice } from "@/data-access/invoice";
import {
  formatSequentialInvoiceNumber,
  nextInvoiceSequence,
} from "@/lib/jobs/intake";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeInvoice, thbToSatang } from "@/lib/staff-api/serializers";
import { fromAppInvoiceStatus } from "@/lib/staff-api/status";

const invoiceInclude = {
  case: {
    select: {
      id: true,
      guestName: true,
      guestPhone: true,
      guestEmail: true,
      user: { select: { name: true, phone: true, email: true } },
    },
  },
} satisfies Prisma.InvoiceInclude;

async function allocateInvoiceNumber(now = new Date()) {
  const year = now.getFullYear();
  const prefix = `INV-${year}-`;
  const rows = await prisma.invoice.findMany({
    where: { invoiceNumber: { startsWith: prefix } },
    select: { invoiceNumber: true },
    orderBy: { invoiceNumber: "desc" },
    take: 50,
  });
  const seq = nextInvoiceSequence(
    rows.map((r) => r.invoiceNumber!).filter(Boolean),
    year,
  );
  return formatSequentialInvoiceNumber(year, seq);
}

export async function GET(request: NextRequest) {
  return withStaffApi(request, async () => {
    const { searchParams } = request.nextUrl;
    const statusParam = searchParams.get("status");
    const q = searchParams.get("q")?.trim();

    const where: Prisma.InvoiceWhereInput = {};
    if (statusParam && statusParam !== "all") {
      const mapped = fromAppInvoiceStatus(statusParam);
      if (mapped === "unpaid") {
        where.status = { in: ["unpaid", "pending_verification"] };
      } else {
        where.status = mapped;
      }
    }
    if (q) {
      where.OR = [
        { invoiceNumber: { contains: q, mode: "insensitive" } },
        { case: { guestName: { contains: q, mode: "insensitive" } } },
        { case: { user: { name: { contains: q, mode: "insensitive" } } } },
      ];
    }

    const rows = await prisma.invoice.findMany({
      where,
      include: invoiceInclude,
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return ok(rows.map(serializeInvoice));
  });
}

export async function POST(request: NextRequest) {
  return withStaffApi(request, async () => {
    const body = await request.json();
    const caseId = String(body.appointmentId ?? body.caseId ?? "").trim();
    if (!caseId) return fail("appointmentId / caseId is required", 400);

    const caseRecord = await prisma.case.findUnique({
      where: { id: caseId },
      select: { id: true, userId: true },
    });
    if (!caseRecord) return fail("Job not found", 404);

    const lineItems = Array.isArray(body.lineItems) ? body.lineItems : [];
    const satangItems = lineItems.map(
      (li: { description?: string; quantity?: number; unitAmountThb?: number }) => {
        const quantity = Number(li.quantity ?? 1);
        const unitAmountSatang = thbToSatang(Number(li.unitAmountThb ?? 0));
        return {
          description: String(li.description ?? "Service"),
          quantity,
          unitAmountSatang,
          lineTotalSatang: quantity * unitAmountSatang,
        };
      },
    );
    const amount =
      satangItems.reduce((sum: number, li: { lineTotalSatang: number }) => sum + li.lineTotalSatang, 0) ||
      thbToSatang(Number(body.totalThb ?? 0));
    const depositAmount = body.depositThb != null ? thbToSatang(Number(body.depositThb)) : undefined;

    let invoiceNumber: string | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        invoiceNumber = await allocateInvoiceNumber();
        break;
      } catch {
        invoiceNumber = null;
      }
    }

    const paymentMethods: string[] = Array.isArray(body.paymentMethods) ? body.paymentMethods : [];
    const paymentMethod =
      paymentMethods.includes("wise")
        ? "wise"
        : paymentMethods.includes("promptpay")
          ? "qr"
          : paymentMethods.includes("kbank") || paymentMethods.includes("bangkok_bank")
            ? "bank"
            : "qr";

    const invoice = await createInvoice({
      caseId,
      userId: caseRecord.userId,
      amount,
      depositAmount,
      currency: "THB",
      status: "draft",
      lineItems: satangItems,
      paymentMethod: paymentMethod as "qr" | "bank" | "wise" | "stripe" | "cash",
      clientAddress: body.notes ?? undefined,
    });

    if (invoiceNumber) {
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { invoiceNumber },
      });
    }

    const full = await prisma.invoice.findUnique({
      where: { id: invoice.id },
      include: invoiceInclude,
    });
    return ok(serializeInvoice(full!), 201);
  });
}
