import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { computeInvoiceTotals, satangToThb, thbToSatang, InvoiceTotalsError } from "@/lib/staff-api/money";
import { fromAppAppointmentStatus, toAppAppointmentStatus, toAppInvoiceStatus } from "@/lib/staff-api/status";
import { isInvoiceNumberConflict } from "@/lib/invoices/numbering";
import { StaffValidationError, invoiceCreateSchema } from "@/lib/staff-api/schemas";
import { dueDateFromBangkokDay } from "@/lib/staff-api/invoices";

describe("staff API money", () => {
  it("keeps satang exact instead of rounding to whole baht", () => {
    expect(satangToThb(123450)).toBe(1234.5);
    expect(satangToThb(99)).toBe(0.99);
    expect(thbToSatang(1234.5)).toBe(123450);
    expect(thbToSatang(0.1 + 0.2)).toBe(30);
  });

  it("computes subtotal, discount, 7% VAT and total on the server", () => {
    const totals = computeInvoiceTotals({
      lineItems: [
        { description: "Driver's licence", quantity: 1, unitAmountSatang: 350000 },
        { description: "Translation", quantity: 2, unitAmountSatang: 75050 },
      ],
      discountSatang: 10000,
      vatEnabled: true,
    });
    expect(totals.subtotalSatang).toBe(500100);
    expect(totals.discountSatang).toBe(10000);
    // 7% of 490,100 = 34,307
    expect(totals.vatSatang).toBe(34307);
    expect(totals.totalSatang).toBe(524407);
    expect(totals.lineItems[1].lineTotalSatang).toBe(150100);
  });

  it("rounds VAT half-up to the satang", () => {
    // 7% of 150 satang = 10.5 → 11
    expect(computeInvoiceTotals({ lineItems: [{ description: "x", quantity: 1, unitAmountSatang: 150 }], vatEnabled: true }).vatSatang).toBe(11);
  });

  it("charges no VAT when the toggle is off", () => {
    const totals = computeInvoiceTotals({ lineItems: [{ description: "x", quantity: 3, unitAmountSatang: 1000 }] });
    expect(totals.vatSatang).toBe(0);
    expect(totals.totalSatang).toBe(3000);
  });

  it("rejects a discount above the subtotal and empty invoices", () => {
    expect(() =>
      computeInvoiceTotals({ lineItems: [{ description: "x", quantity: 1, unitAmountSatang: 1000 }], discountSatang: 1001 }),
    ).toThrow(InvoiceTotalsError);
    expect(() => computeInvoiceTotals({ lineItems: [] })).toThrow(InvoiceTotalsError);
  });

  it("rejects amounts with more than two decimals and requires line items", () => {
    const base = { appointmentId: "case_1", lineItems: [{ description: "x", quantity: 1, unitAmountThb: 10.555 }] };
    expect(invoiceCreateSchema.safeParse(base).success).toBe(false);
    expect(invoiceCreateSchema.safeParse({ ...base, lineItems: [] }).success).toBe(false);
    expect(invoiceCreateSchema.safeParse({ appointmentId: "case_1", lineItems: [{ description: "x", quantity: 1, unitAmountThb: 10.55 }] }).success).toBe(true);
  });
});

describe("staff API statuses", () => {
  const now = new Date("2026-12-11T05:00:00Z");

  it("derives overdue from the due date for sent invoices only", () => {
    expect(toAppInvoiceStatus("unpaid", new Date("2026-12-10T16:59:59Z"), now)).toBe("overdue");
    expect(toAppInvoiceStatus("unpaid", new Date("2026-12-12T00:00:00Z"), now)).toBe("sent");
    expect(toAppInvoiceStatus("unpaid", null, now)).toBe("sent");
    expect(toAppInvoiceStatus("pending_verification", new Date("2026-12-01T00:00:00Z"), now)).toBe("sent");
    expect(toAppInvoiceStatus("paid", new Date("2026-12-01T00:00:00Z"), now)).toBe("paid");
    expect(toAppInvoiceStatus("draft", new Date("2026-12-01T00:00:00Z"), now)).toBe("draft");
  });

  it("makes a due date last until the end of that Bangkok day", () => {
    expect(dueDateFromBangkokDay("2026-12-20")?.toISOString()).toBe("2026-12-20T16:59:59.999Z");
    expect(dueDateFromBangkokDay(null)).toBeNull();
  });

  it("maps app statuses and rejects unknown ones instead of passing them to the database", () => {
    expect(fromAppAppointmentStatus("scheduled")).toBe("confirmed");
    expect(fromAppAppointmentStatus("in_progress")).toBe("in_progress");
    expect(fromAppAppointmentStatus("cancelled")).toBe("cancelled");
    expect(fromAppAppointmentStatus("awaiting_payment")).toBe("awaiting_payment");
    expect(() => fromAppAppointmentStatus("deleted")).toThrow(StaffValidationError);
    expect(toAppAppointmentStatus("milestone_due")).toBe("in_progress");
    expect(toAppAppointmentStatus("refunded")).toBe("cancelled");
  });
});

describe("invoice number conflicts", () => {
  it("recognises a unique-index clash on invoice_number only", () => {
    const clash = new Prisma.PrismaClientKnownRequestError("dup", {
      code: "P2002",
      clientVersion: "6",
      meta: { target: ["invoice_number"] },
    });
    const otherClash = new Prisma.PrismaClientKnownRequestError("dup", {
      code: "P2002",
      clientVersion: "6",
      meta: { target: ["legacy_order_id"] },
    });
    expect(isInvoiceNumberConflict(clash)).toBe(true);
    expect(isInvoiceNumberConflict(otherClash)).toBe(false);
    expect(isInvoiceNumberConflict(new Error("x"))).toBe(false);
  });
});

describe("PATCH bodies", () => {
  it("keeps absent optional fields undefined so they are left unchanged", async () => {
    const { appointmentUpdateSchema, invoiceUpdateSchema } = await import("@/lib/staff-api/schemas");
    const appt = appointmentUpdateSchema.parse({ clientName: "Ann" });
    expect(appt.phone).toBeUndefined();
    expect(appt.location).toBeUndefined();
    expect(appt.notes).toBeUndefined();
    expect(appointmentUpdateSchema.parse({ phone: "" }).phone).toBeNull();
    expect(invoiceUpdateSchema.parse({ status: "sent" }).notes).toBeUndefined();
  });
});
