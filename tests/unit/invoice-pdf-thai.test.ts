import { writeFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.fn();
// No appSetting delegate: payment settings fall back to their defaults.
vi.mock("@/lib/db", () => ({ prisma: { invoice: { findUnique: (...args: unknown[]) => findUnique(...args) } } }));

import { renderInvoicePdf } from "@/lib/invoices/render-pdf";

function invoiceRow(overrides: { guestName: string; description: string; jobDescription: string | null }) {
  return {
    id: "inv_test_0001",
    invoiceNumber: "INV-2026-00042",
    amount: 321_000,
    depositAmount: null,
    discountAmount: 10_000,
    vatAmount: 21_000,
    currency: "THB",
    status: "unpaid",
    createdAt: new Date("2026-12-11T03:00:00Z"),
    dueDate: new Date("2026-12-18T16:59:59Z"),
    paidAt: null,
    clientAddress: null,
    lineItems: [
      { description: overrides.description, quantity: 2, unitAmountSatang: 150_000, lineTotalSatang: 300_000 },
      { description: "Document translation", quantity: 1, unitAmountSatang: 10_000, lineTotalSatang: 10_000 },
    ],
    payments: [],
    user: null,
    case: {
      caseNumber: "CASE-0042",
      guestName: overrides.guestName,
      guestEmail: "customer@example.com",
      guestPhone: "+66 81 234 5678",
      service: { name: "Visa assistance" },
      otherServiceName: null,
      jobDescription: overrides.jobDescription,
      scheduledAt: new Date("2026-12-15T03:00:00Z"),
      scheduleTimeTbd: false,
      location: "Bangkok",
      leadSource: "line",
      salesPerson: null,
      staffAssignments: [],
      documentsRequired: [],
      intakeIdempotencyKey: null,
    },
  };
}

describe("invoice PDF Thai text", () => {
  beforeEach(() => findUnique.mockReset());

  it("embeds Noto Sans Thai when the invoice has Thai text", async () => {
    findUnique.mockResolvedValue(
      invoiceRow({ guestName: "สมชาย ใจดี", description: "ต่ออายุวีซ่า (Visa extension)", jobDescription: "นัดที่สำนักงานตรวจคนเข้าเมือง" }),
    );
    const rendered = await renderInvoicePdf("inv_test_0001");
    expect(rendered).not.toBeNull();
    const pdf = rendered!.content;
    // Set INVOICE_PDF_OUT to look at the result.
    if (process.env.INVOICE_PDF_OUT) writeFileSync(process.env.INVOICE_PDF_OUT, pdf);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.toString("latin1")).toContain("NotoSansThai");
  });

  it("keeps English-only invoices in Helvetica without the Thai font", async () => {
    findUnique.mockResolvedValue(invoiceRow({ guestName: "John Smith", description: "Visa extension", jobDescription: null }));
    const rendered = await renderInvoicePdf("inv_test_0001");
    const text = rendered!.content.toString("latin1");
    expect(text).toContain("Helvetica");
    expect(text).not.toContain("NotoSansThai");
  });
});
