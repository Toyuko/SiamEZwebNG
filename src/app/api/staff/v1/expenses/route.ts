import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { createFinancialTransaction } from "@/data-access/financial";
import { uploadAndCreateDocument } from "@/lib/domain/documents";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeExpense, thbToSatang } from "@/lib/staff-api/serializers";

const CATEGORY_MAP: Record<string, string> = {
  gov_fee: "Government fee",
  toll: "Toll / expressway",
  printing: "Printing",
  transport: "Transport / Grab",
  other: "Other expense",
};

export async function GET(request: NextRequest) {
  return withStaffApi(request, async () => {
    const appointmentId = request.nextUrl.searchParams.get("appointmentId");
    const rows = await prisma.financialTransaction.findMany({
      where: {
        type: { in: ["CASE_EXPENSE", "OPERATING_EXPENSE"] },
        ...(appointmentId ? { caseId: appointmentId } : {}),
      },
      include: { receiptDocument: { select: { storageKey: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return ok(rows.map(serializeExpense));
  });
}

export async function POST(request: NextRequest) {
  return withStaffApi(request, async (actor) => {
    const contentType = request.headers.get("content-type") ?? "";
    let amountThb = 0;
    let category = "other";
    let description = "";
    let appointmentId: string | undefined;
    let receiptDocumentId: string | undefined;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      amountThb = Number(form.get("amountThb") ?? 0);
      category = String(form.get("category") ?? "other");
      description = String(form.get("description") ?? "");
      appointmentId = String(form.get("appointmentId") ?? "") || undefined;
      const file = form.get("file");
      if (file instanceof File && file.size > 0) {
        const doc = await uploadAndCreateDocument({
          file,
          caseId: appointmentId ?? null,
          uploadedBy: actor.userId,
          documentType: "expense_receipt",
        });
        receiptDocumentId = doc.id;
      }
    } else {
      const body = await request.json();
      amountThb = Number(body.amountThb ?? 0);
      category = String(body.category ?? "other");
      description = String(body.description ?? "");
      appointmentId = body.appointmentId ? String(body.appointmentId) : undefined;
      if (body.receiptUri) {
        const doc = await prisma.document.create({
          data: {
            caseId: appointmentId ?? null,
            name: "expense-receipt.jpg",
            storageKey: String(body.receiptUri),
            uploadedBy: actor.userId,
            documentType: "expense_receipt",
            mimeType: "image/jpeg",
          },
        });
        receiptDocumentId = doc.id;
      }
    }

    if (!amountThb || amountThb <= 0) return fail("amountThb must be > 0", 400);

    const row = await createFinancialTransaction(
      {
        caseId: appointmentId ?? null,
        staffId: actor.userId,
        type: appointmentId ? "CASE_EXPENSE" : "OPERATING_EXPENSE",
        category: CATEGORY_MAP[category] ?? category,
        description: description || CATEGORY_MAP[category] || "Expense",
        amount: thbToSatang(amountThb),
        transactionDate: new Date(),
        paymentStatus: "PAID",
        paidAt: new Date(),
        receiptDocumentId,
        createdById: actor.userId,
      },
      actor.userId,
    );

    const full = await prisma.financialTransaction.findUnique({
      where: { id: row.id },
      include: { receiptDocument: { select: { storageKey: true } } },
    });
    return ok(serializeExpense(full!), 201);
  });
}
