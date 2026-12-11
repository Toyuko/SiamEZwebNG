/**
 * Money for the staff mobile API.
 *
 * The database stores integer satang. The API sends THB as a number with up to two
 * decimals (1234.5 = ฿1,234.50) and never rounds to whole baht. Every total is computed
 * here on the server; client-sent totals are ignored.
 */

export const THAI_VAT_RATE_PERCENT = 7;

/** Exact satang → THB (two decimals at most). */
export function satangToThb(satang: number | null | undefined): number {
  return Math.round(satang ?? 0) / 100;
}

/** THB → satang, rounded to the nearest satang. */
export function thbToSatang(thb: number): number {
  return Math.round(thb * 100);
}

export type LineItemInput = { description: string; quantity: number; unitAmountSatang: number };

export type StoredLineItem = LineItemInput & { lineTotalSatang: number };

export type InvoiceTotals = {
  lineItems: StoredLineItem[];
  subtotalSatang: number;
  discountSatang: number;
  vatSatang: number;
  /** Grand total, stored as `Invoice.amount`. */
  totalSatang: number;
};

export class InvoiceTotalsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvoiceTotalsError";
  }
}

/**
 * subtotal = Σ round(qty × unit); VAT = 7% of (subtotal − discount), rounded half-up to
 * the satang; total = subtotal − discount + VAT.
 */
export function computeInvoiceTotals(input: {
  lineItems: LineItemInput[];
  discountSatang?: number;
  vatEnabled?: boolean;
}): InvoiceTotals {
  if (input.lineItems.length === 0) throw new InvoiceTotalsError("Add at least one line item");
  const lineItems = input.lineItems.map((item) => ({
    ...item,
    lineTotalSatang: Math.round(item.quantity * item.unitAmountSatang),
  }));
  const subtotalSatang = lineItems.reduce((sum, item) => sum + item.lineTotalSatang, 0);
  const discountSatang = Math.round(input.discountSatang ?? 0);
  if (discountSatang < 0) throw new InvoiceTotalsError("Discount cannot be negative");
  if (discountSatang > subtotalSatang) throw new InvoiceTotalsError("Discount cannot exceed the subtotal");
  const taxable = subtotalSatang - discountSatang;
  const vatSatang = input.vatEnabled ? Math.round((taxable * THAI_VAT_RATE_PERCENT) / 100) : 0;
  return {
    lineItems,
    subtotalSatang,
    discountSatang,
    vatSatang,
    totalSatang: taxable + vatSatang,
  };
}
