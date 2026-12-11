import { Prisma, type InvoicePaymentMethod } from "@prisma/client";
import { prisma } from "@/lib/db";
import { bangkokDateTime } from "@/lib/jobs/intake";
import { allocateInvoiceNumber, isInvoiceNumberConflict } from "@/lib/invoices/numbering";
import { enforceLicenceInvoiceGate } from "@/lib/licence-verification/billing-gate";
import { computeInvoiceTotals, thbToSatang, type InvoiceTotals } from "@/lib/staff-api/money";

export const staffInvoiceInclude = {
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

export async function loadStaffInvoice(id: string) {
  return prisma.invoice.findUnique({ where: { id }, include: staffInvoiceInclude });
}

/** A due date is a Bangkok calendar day; the invoice is overdue after that day ends. */
export function dueDateFromBangkokDay(day: string | null | undefined): Date | null {
  if (!day) return null;
  const endOfDay = bangkokDateTime(day, "23:59");
  return endOfDay ? new Date(endOfDay.getTime() + 59_999) : null;
}

export function totalsFromThb(input: {
  lineItems: { description: string; quantity: number; unitAmountThb: number }[];
  discountThb?: number;
  vatEnabled?: boolean;
}): InvoiceTotals {
  return computeInvoiceTotals({
    lineItems: input.lineItems.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitAmountSatang: thbToSatang(item.unitAmountThb),
    })),
    discountSatang: thbToSatang(input.discountThb ?? 0),
    vatEnabled: input.vatEnabled,
  });
}

/** App payment-method chips → the single method stored on the invoice. */
export function invoicePaymentMethod(methods: string[]): InvoicePaymentMethod {
  if (methods.includes("wise")) return "wise";
  if (methods.includes("promptpay")) return "qr";
  if (methods.includes("kbank") || methods.includes("bangkok_bank") || methods.includes("bank")) return "bank";
  return "qr";
}

const MAX_NUMBER_ATTEMPTS = 3;

/**
 * Creates a draft invoice with its `INV-YYYY-NNNNN` number in one transaction. If another
 * invoice takes the same number first, the whole transaction is retried with a fresh number.
 */
export async function createNumberedDraftInvoice(input: {
  caseId: string;
  userId: string | null;
  totals: InvoiceTotals;
  depositSatang: number | null;
  dueDate: Date | null;
  paymentMethod: InvoicePaymentMethod;
  notes: string | null;
  now?: Date;
}) {
  await enforceLicenceInvoiceGate({ caseId: input.caseId });
  const now = input.now ?? new Date();
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const invoiceNumber = await allocateInvoiceNumber(tx, now);
        return tx.invoice.create({
          data: {
            invoiceNumber,
            caseId: input.caseId,
            userId: input.userId,
            amount: input.totals.totalSatang,
            discountAmount: input.totals.discountSatang,
            vatAmount: input.totals.vatSatang,
            depositAmount: input.depositSatang,
            currency: "THB",
            status: "draft",
            kind: "full",
            paymentMethod: input.paymentMethod,
            dueDate: input.dueDate,
            lineItems: input.totals.lineItems,
            clientAddress: input.notes,
          },
          select: { id: true },
        });
      });
    } catch (error) {
      if (attempt < MAX_NUMBER_ATTEMPTS && isInvoiceNumberConflict(error)) continue;
      throw error;
    }
  }
}
