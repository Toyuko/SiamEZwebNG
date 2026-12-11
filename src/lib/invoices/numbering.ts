import { Prisma } from "@prisma/client";
import {
  bangkokDateInputValue,
  formatSequentialInvoiceNumber,
  nextInvoiceSequence,
} from "@/lib/jobs/intake";

/**
 * Next `INV-YYYY-NNNNN` number (year in Asia/Bangkok). Shared by admin job intake and
 * the staff mobile API so both draw from one sequence.
 *
 * Must run inside the transaction that writes the invoice. Two concurrent writers can
 * still pick the same number; the unique index on `invoice_number` rejects the second
 * with P2002, and callers retry the whole transaction (see `isInvoiceNumberConflict`).
 */
export async function allocateInvoiceNumber(tx: Prisma.TransactionClient, now: Date): Promise<string> {
  const year = Number(bangkokDateInputValue(now).slice(0, 4));
  const rows = await tx.invoice.findMany({
    where: { invoiceNumber: { startsWith: `INV-${year}-` } },
    select: { invoiceNumber: true },
  });
  const sequence = nextInvoiceSequence(
    rows.map((row) => row.invoiceNumber).filter((value): value is string => Boolean(value)),
    year
  );
  return formatSequentialInvoiceNumber(year, sequence);
}

/** True when a write failed because another invoice took the same number first. */
export function isInvoiceNumberConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") return false;
  const target = (error.meta as { target?: unknown } | undefined)?.target;
  const fields = Array.isArray(target) ? target.map(String) : [String(target ?? "")];
  return fields.some((field) => field.includes("invoice_number") || field.includes("invoiceNumber"));
}
