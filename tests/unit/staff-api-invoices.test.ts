import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";

vi.mock("@/lib/auth/requireApiStaff", () => ({
  requireApiStaff: vi.fn(async () => ({ userId: "staff_1", role: "staff" })),
}));
vi.mock("@/lib/licence-verification/billing-gate", () => ({ enforceLicenceInvoiceGate: vi.fn() }));
vi.mock("@/lib/payments/manual", () => ({ settleManualInvoicePayment: vi.fn() }));
vi.mock("@/lib/db", () => {
  const prisma = {
    user: { findUnique: vi.fn() },
    case: { findUnique: vi.fn() },
    invoice: { findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  };
  return { prisma };
});

import { prisma } from "@/lib/db";
import { settleManualInvoicePayment } from "@/lib/payments/manual";
import { GET as listInvoices, POST as createInvoice } from "@/app/api/staff/v1/invoices/route";
import { PATCH as patchInvoice } from "@/app/api/staff/v1/invoices/[id]/route";

const db = vi.mocked(prisma, true);
const settle = vi.mocked(settleManualInvoicePayment);

function invoiceRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "inv_1",
    invoiceNumber: "INV-2026-00007",
    caseId: "case_1",
    userId: "cust_1",
    amount: 524407,
    depositAmount: null,
    discountAmount: 10000,
    vatAmount: 34307,
    status: "draft",
    dueDate: null,
    sentAt: null,
    paidAt: null,
    createdAt: new Date("2026-12-11T00:00:00Z"),
    updatedAt: new Date("2026-12-11T00:00:00Z"),
    lineItems: [{ description: "Licence", quantity: 1, unitAmountSatang: 500100, lineTotalSatang: 500100 }],
    clientAddress: null,
    paymentMethod: "qr",
    case: { id: "case_1", guestName: null, guestPhone: null, guestEmail: null, user: { name: "Ann", phone: null, email: "ann@x.com" } },
    ...overrides,
  };
}

function req(method: string, url: string, body?: unknown) {
  return new NextRequest(`http://localhost/api/staff/v1${url}`, {
    method,
    headers: { authorization: "Bearer t", "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const ctx = { params: Promise.resolve({ id: "inv_1" }) };

beforeEach(() => {
  db.user.findUnique.mockResolvedValue({ id: "staff_1", email: "s@x.com", name: "S", role: "staff", active: true } as never);
  db.case.findUnique.mockResolvedValue({ id: "case_1", userId: "cust_1" } as never);
  db.invoice.findUnique.mockReset();
  db.invoice.update.mockReset().mockResolvedValue({} as never);
  db.$transaction.mockReset();
  settle.mockReset();
});

describe("POST /api/staff/v1/invoices", () => {
  it("computes totals on the server, ignores client totals and numbers the invoice", async () => {
    let created: { data: Record<string, unknown> } | undefined;
    db.$transaction.mockImplementation((async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        invoice: {
          findMany: vi.fn(async () => [{ invoiceNumber: "INV-2026-00006" }]),
          create: vi.fn(async (args: { data: Record<string, unknown> }) => {
            created = args;
            return { id: "inv_1" };
          }),
        },
      })) as never);
    db.invoice.findUnique.mockResolvedValue(invoiceRow() as never);

    const res = await createInvoice(
      req("POST", "/invoices", {
        appointmentId: "case_1",
        lineItems: [
          { description: "Driver's licence", quantity: 1, unitAmountThb: 3500 },
          { description: "Translation", quantity: 2, unitAmountThb: 750.5 },
        ],
        discountThb: 100,
        vatEnabled: true,
        totalThb: 1, // must be ignored
        dueDate: "2026-12-20",
      }),
    );
    expect(res.status).toBe(201);
    expect(created!.data).toMatchObject({
      invoiceNumber: "INV-2026-00007",
      amount: 524407,
      discountAmount: 10000,
      vatAmount: 34307,
      status: "draft",
      userId: "cust_1",
    });
    expect((created!.data.dueDate as Date).toISOString()).toBe("2026-12-20T16:59:59.999Z");
    const { data } = await res.json();
    expect(data).toMatchObject({ invoiceNumber: "INV-2026-00007", totalThb: 5244.07, vatThb: 343.07, discountThb: 100, subtotalThb: 5001 });
  });

  it("retries the whole transaction when another invoice takes the same number", async () => {
    const clash = new Prisma.PrismaClientKnownRequestError("dup", {
      code: "P2002",
      clientVersion: "6",
      meta: { target: ["invoice_number"] },
    });
    db.$transaction.mockRejectedValueOnce(clash).mockResolvedValueOnce({ id: "inv_1" } as never);
    db.invoice.findUnique.mockResolvedValue(invoiceRow() as never);
    const res = await createInvoice(
      req("POST", "/invoices", { appointmentId: "case_1", lineItems: [{ description: "x", quantity: 1, unitAmountThb: 10 }] }),
    );
    expect(res.status).toBe(201);
    expect(db.$transaction).toHaveBeenCalledTimes(2);
  });

  it("returns 422 with field errors for an invalid body and 404 for an unknown appointment", async () => {
    const bad = await createInvoice(req("POST", "/invoices", { appointmentId: "case_1", lineItems: [] }));
    expect(bad.status).toBe(422);
    expect((await bad.json()).fieldErrors).toHaveProperty("lineItems");
    db.case.findUnique.mockResolvedValue(null);
    const missing = await createInvoice(
      req("POST", "/invoices", { appointmentId: "nope", lineItems: [{ description: "x", quantity: 1, unitAmountThb: 10 }] }),
    );
    expect(missing.status).toBe(404);
  });
});

describe("PATCH /api/staff/v1/invoices/:id", () => {
  it("records a real payment when status is set to paid", async () => {
    db.invoice.findUnique
      .mockResolvedValueOnce({ ...invoiceRow({ status: "unpaid" }), payments: [] } as never)
      .mockResolvedValueOnce(invoiceRow({ status: "paid" }) as never);
    settle.mockResolvedValue({ success: true, paymentId: "pay_1" } as never);
    const res = await patchInvoice(req("PATCH", "/invoices/inv_1", { status: "paid" }), ctx);
    expect(res.status).toBe(200);
    expect(settle).toHaveBeenCalledWith({ invoiceId: "inv_1", method: "bank" });
    expect(db.invoice.update).not.toHaveBeenCalled();
  });

  it("refuses to change amounts once a payment exists", async () => {
    db.invoice.findUnique.mockResolvedValueOnce({ ...invoiceRow({ status: "unpaid" }), payments: [{ id: "pay_1" }] } as never);
    const res = await patchInvoice(req("PATCH", "/invoices/inv_1", { discountThb: 50 }), ctx);
    expect(res.status).toBe(409);
    expect(db.invoice.update).not.toHaveBeenCalled();
  });

  it("recomputes totals from stored line items when only VAT changes", async () => {
    db.invoice.findUnique
      .mockResolvedValueOnce({ ...invoiceRow({ discountAmount: 0, vatAmount: 0, amount: 500100 }), payments: [] } as never)
      .mockResolvedValueOnce(invoiceRow() as never);
    const res = await patchInvoice(req("PATCH", "/invoices/inv_1", { vatEnabled: true }), ctx);
    expect(res.status).toBe(200);
    expect(db.invoice.update.mock.calls[0][0]).toMatchObject({
      data: { amount: 535107, vatAmount: 35007, discountAmount: 0 },
    });
  });

  it("rejects unknown statuses with 422", async () => {
    const res = await patchInvoice(req("PATCH", "/invoices/inv_1", { status: "refunded" }), ctx);
    expect(res.status).toBe(422);
  });
});

describe("GET /api/staff/v1/invoices", () => {
  it("filters overdue as sent invoices past their due date", async () => {
    db.invoice.findMany.mockResolvedValue([] as never);
    const res = await listInvoices(req("GET", "/invoices?status=overdue"));
    expect(res.status).toBe(200);
    const where = (db.invoice.findMany.mock.calls[0][0] as { where: Record<string, unknown> }).where;
    expect(where.status).toBe("unpaid");
    expect(where.dueDate).toHaveProperty("lt");
  });

  it("rejects an unknown status filter", async () => {
    const res = await listInvoices(req("GET", "/invoices?status=bogus"));
    expect(res.status).toBe(400);
  });
});
