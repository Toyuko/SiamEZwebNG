import { paymentConfig } from "@/config/payments";
import { site } from "@/config/site";
import { prisma } from "@/lib/db";
import { getPaymentSettings } from "@/lib/payment-settings";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { invoiceDocumentTitle, invoiceTotalLabel } from "@/lib/invoices/status";
import { displayInvoiceNumber } from "@/lib/jobs/intake";
import { generatePromptPayQRPayload } from "@/lib/payments/qr";
import QRCode from "qrcode";

function formatMoney(satang: number, currency: string) {
  return new Intl.NumberFormat("en-TH", {
    style: "currency",
    currency: currency || "THB",
    minimumFractionDigits: 2,
  }).format(satang / 100);
}

type LineRow = {
  description?: string;
  quantity?: number;
  unitAmountSatang?: number;
  lineTotalSatang?: number;
};

function parseLineItems(raw: unknown): LineRow[] | null {
  if (!raw || !Array.isArray(raw)) return null;
  return raw as LineRow[];
}

function formatDate(d: Date) {
  return new Intl.DateTimeFormat("en-US").format(d);
}

function textOrDash(v: string | null | undefined) {
  return v?.trim() || "-";
}

async function readPngDataUrl(candidates: (string | null | undefined)[]) {
  for (const filePath of candidates) {
    if (!filePath) continue;
    try {
      const bytes = await readFile(filePath);
      return `data:image/png;base64,${bytes.toString("base64")}`;
    } catch {
      // Try next candidate.
    }
  }
  return null;
}

async function readThaiQrDataUrl(configured: string | null) {
  return readPngDataUrl([
    configured,
    path.join(process.cwd(), "public", "images", "payments", "thai-qr-payment.png"),
  ]);
}

/**
 * PromptPay QR with the amount filled in, so the customer's banking app pre-fills it.
 * Returns null (caller falls back to the static Thai QR image) when no PromptPay ID is
 * configured or nothing is due.
 */
async function promptPayAmountQrDataUrl(promptPayId: string | null | undefined, amountSatang: number) {
  const id = promptPayId?.trim();
  if (!id || amountSatang <= 0) return null;
  try {
    return await QRCode.toDataURL(generatePromptPayQRPayload(amountSatang, undefined, id), {
      margin: 1,
      width: 512,
    });
  } catch (error) {
    console.error("[invoice-pdf] PromptPay QR failed; using static QR image", error);
    return null;
  }
}

/**
 * Thai text: jsPDF's built-in Helvetica has no Thai glyphs, so strings containing Thai are
 * drawn with Noto Sans Thai (the site's Thai font, OFL-1.1, see fonts/OFL.txt). Everything
 * else stays in Helvetica, so English-only invoices look as before. jsPDF does not shape
 * text, so stacked marks (vowel + tone) sit at default positions: readable, not typeset.
 */
const THAI_TEXT = /[\u0E00-\u0E7F]/;
const THAI_FONT = "NotoSansThai";
const THAI_FONT_DIR = path.join(process.cwd(), "src", "lib", "invoices", "fonts");
let thaiFontFiles: Promise<{ regular: string; bold: string } | null> | null = null;

function loadThaiFontFiles() {
  thaiFontFiles ??= Promise.all([
    readFile(path.join(THAI_FONT_DIR, "NotoSansThai-Regular.ttf")),
    readFile(path.join(THAI_FONT_DIR, "NotoSansThai-Bold.ttf")),
  ])
    .then(([regular, bold]) => ({ regular: regular.toString("base64"), bold: bold.toString("base64") }))
    .catch((error: unknown) => {
      console.error("[invoice-pdf] Thai font missing; Thai text will not render", error);
      thaiFontFiles = null; // retry on the next render
      return null;
    });
  return thaiFontFiles;
}

function containsThai(value: unknown): boolean {
  if (typeof value === "string") return THAI_TEXT.test(value);
  return Array.isArray(value) && value.some(containsThai);
}

/**
 * Routes Thai strings in text() / splitTextToSize() to the Thai font. jsPDF embeds every
 * registered font, so the font is registered only when the first Thai string appears:
 * English-only invoices stay as small as before. Returns the registration function for
 * the autoTable hook.
 */
function enableThaiText(doc: jsPDF, fonts: { regular: string; bold: string }) {
  let registered = false;
  const registerThaiFont = () => {
    if (registered) return;
    registered = true;
    doc.addFileToVFS("NotoSansThai-Regular.ttf", fonts.regular);
    doc.addFont("NotoSansThai-Regular.ttf", THAI_FONT, "normal");
    doc.addFileToVFS("NotoSansThai-Bold.ttf", fonts.bold);
    doc.addFont("NotoSansThai-Bold.ttf", THAI_FONT, "bold");
  };

  const inThaiFont = <T>(value: unknown, draw: () => T): T => {
    if (!containsThai(value)) return draw();
    registerThaiFont();
    const { fontName, fontStyle } = doc.getFont();
    doc.setFont(THAI_FONT, fontStyle === "bold" ? "bold" : "normal");
    try {
      return draw();
    } finally {
      doc.setFont(fontName, fontStyle);
    }
  };
  const text = doc.text.bind(doc) as (...args: unknown[]) => jsPDF;
  doc.text = ((...args: unknown[]) => inThaiFont(args[0], () => text(...args))) as unknown as typeof doc.text;
  const split = doc.splitTextToSize.bind(doc) as (...args: unknown[]) => string[];
  doc.splitTextToSize = ((...args: unknown[]) => inThaiFont(args[0], () => split(...args))) as unknown as typeof doc.splitTextToSize;
  return registerThaiFont;
}

/** autoTable measures and draws cells itself: give Thai cells the Thai font (if loaded). */
function thaiCellFont(registerThaiFont: (() => void) | null) {
  return {
    didParseCell: (data: { cell: { text: string[]; styles: { font: string } } }) => {
      if (!registerThaiFont || !containsThai(data.cell.text)) return;
      registerThaiFont();
      data.cell.styles.font = THAI_FONT;
    },
  };
}

async function readWiseQrDataUrl() {
  return readPngDataUrl([
    path.join(process.cwd(), "public", "images", "payment", "wise-qr.png"),
  ]);
}

export async function renderInvoicePdf(id: string): Promise<{
  filename: string;
  content: Buffer;
  intake: boolean;
} | null> {
  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: {
      case: {
        include: {
          service: true,
          user: true,
          salesPerson: { select: { id: true, name: true, email: true } },
          staffAssignments: { include: { user: { select: { id: true, name: true, email: true } } } },
        },
      },
      user: true,
      payments: true,
    },
  });

  if (!inv) return null;

  const clientName = inv.user?.name ?? inv.case.guestName ?? inv.user?.email ?? inv.case.guestEmail ?? "—";
  const clientEmail = inv.user?.email ?? inv.case.guestEmail ?? "—";
  const clientPhone = inv.user?.phone ?? inv.case.guestPhone ?? "—";
  const clientAddress = inv.clientAddress?.trim() || "—";
  const issueDate = formatDate(inv.createdAt);
  const dueDate = inv.dueDate ? formatDate(inv.dueDate) : "-";
  const invoiceRef = displayInvoiceNumber(inv);
  const paymentSettings = await getPaymentSettings();
  const approvedPaid = (inv.payments ?? [])
    .filter((payment) => payment.status === "approved")
    .reduce((sum, payment) => sum + payment.amount, 0);
  const depositDueFirst =
    approvedPaid === 0 && inv.depositAmount != null && inv.depositAmount > 0 && inv.depositAmount < inv.amount;
  const amountDueNow = inv.status === "paid" ? 0 : depositDueFirst ? inv.depositAmount! : Math.max(0, inv.amount - approvedPaid);
  const [staticThaiQrDataUrl, wiseQrDataUrl, promptPayQrDataUrl, thaiFontData] = await Promise.all([
    readThaiQrDataUrl(paymentSettings.qrImagePath),
    readWiseQrDataUrl(),
    promptPayAmountQrDataUrl(paymentSettings.promptPayId, amountDueNow),
    loadThaiFontFiles(),
  ]);
  const thaiQrDataUrl = promptPayQrDataUrl ?? staticThaiQrDataUrl;

  const doc = new jsPDF();
  const thaiCells = thaiCellFont(thaiFontData ? enableThaiText(doc, thaiFontData) : null);
  const margin = 16;
  const pageW = doc.internal.pageSize.getWidth();
  let y = margin;

  // Header / company block
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("SiamEZ", margin, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  y += 6;
  doc.text(site.address.line1, margin, y);
  y += 4.5;
  doc.text(site.address.line2, margin, y);
  y += 4.5;
  doc.text("Phone +66 64 343 8768", margin, y);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(invoiceDocumentTitle(inv.status), pageW - margin, margin + 2, { align: "right" });
  if (inv.status === "paid") {
    doc.setTextColor(22, 163, 74);
    doc.setFontSize(12);
    doc.text("PAID", pageW - margin, margin + 8, { align: "right" });
    doc.setTextColor(0, 0, 0);
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const headerY = inv.status === "paid" ? 14 : 9;
  doc.text(`INVOICE NO. ${invoiceRef}`, pageW - margin, margin + headerY, { align: "right" });
  doc.text(`DATE ${issueDate}`, pageW - margin, margin + headerY + 5, { align: "right" });
  doc.text(
    inv.status === "paid" && inv.paidAt
      ? `PAID ${formatDate(inv.paidAt)}`
      : `DUE ${dueDate}`,
    pageW - margin,
    margin + headerY + 10,
    { align: "right" }
  );

  y += 10;
  doc.setDrawColor(220);
  doc.line(margin, y, pageW - margin, y);
  y += 7;

  // Bill-to + info section
  doc.setFont("helvetica", "bold");
  doc.text("BILL TO", margin, y);
  doc.text("INSTRUCTIONS", pageW / 2 + 10, y);
  doc.setFont("helvetica", "normal");
  y += 5;
  doc.text(clientName, margin, y);
  y += 4.5;
  doc.text(clientEmail, margin, y);
  y += 4.5;
  doc.text(clientPhone, margin, y);
  y += 4.5;
  const addressLines = doc.splitTextToSize(clientAddress, pageW / 2 - margin - 6);
  doc.text(addressLines, margin, y);
  y += Math.max(4.5, addressLines.length * 4.2);
  doc.text(`Case: ${inv.case.caseNumber}`, margin, y);
  y += 4.5;
  doc.text(`Service: ${inv.case.service?.name ?? inv.case.otherServiceName ?? "—"}`, margin, y);
  if (inv.case.jobDescription) {
    y += 4.5;
    const description = doc.splitTextToSize(inv.case.jobDescription, pageW / 2 - margin - 6);
    doc.text(description, margin, y);
    y += Math.max(0, (description.length - 1) * 4.2);
  }
  if (inv.case.scheduledAt) {
    y += 4.5;
    const when = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(inv.case.scheduledAt);
    const time = inv.case.scheduleTimeTbd
      ? "TBD"
      : new Intl.DateTimeFormat("en-US", {
          timeZone: "Asia/Bangkok",
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        }).format(inv.case.scheduledAt);
    doc.text(`Schedule: ${when} ${time}`, margin, y);
  }
  if (inv.case.location) {
    y += 4.5;
    doc.text(`Location: ${inv.case.location}`, margin, y);
  }
  const assigned = inv.case.staffAssignments[0]?.user;
  if (inv.case.salesPerson || assigned) {
    y += 4.5;
    doc.text(
      `Closed by: ${inv.case.salesPerson?.name ?? inv.case.salesPerson?.email ?? "—"}`,
      margin,
      y
    );
    y += 4.5;
    doc.text(`Assigned: ${assigned?.name ?? assigned?.email ?? "TBD"}`, margin, y);
  }
  const docs = Array.isArray(inv.case.documentsRequired)
    ? inv.case.documentsRequired.filter((item): item is string => typeof item === "string")
    : [];
  if (docs.length > 0) {
    y += 4.5;
    doc.text(`Documents: ${docs.join(", ")}`, margin, y);
  }

  const instructions = doc.splitTextToSize(
    inv.status === "paid"
      ? "This invoice has been paid in full. Thank you. Keep this copy for your records."
      : "Please make payment as soon as possible to secure your reservation. Payment details are on page 2.",
    pageW / 2 - margin - 8
  );
  doc.text(instructions, pageW / 2 + 10, y - 18);
  y += 8;

  const lines = parseLineItems(inv.lineItems);
  const body: (string | number)[][] =
    lines?.length ?
      lines.map((row) => [
        String(row.quantity ?? 1),
        String(row.description ?? ""),
        formatMoney(Number(row.unitAmountSatang ?? 0), inv.currency).replace(/[^\d.,-]/g, ""),
        formatMoney(Number(row.lineTotalSatang ?? 0), inv.currency).replace(/[^\d.,-]/g, ""),
      ])
    : [[
        "1",
        "Invoice total",
        formatMoney(inv.amount, inv.currency).replace(/[^\d.,-]/g, ""),
        formatMoney(inv.amount, inv.currency).replace(/[^\d.,-]/g, ""),
      ]];

  autoTable(doc, {
    ...thaiCells,
    startY: y,
    head: [["Quantity", "Description", "Unit Price", "Total"]],
    body,
    theme: "grid",
    styles: { fontSize: 10, cellPadding: 2.5, lineWidth: 0.1, lineColor: [220, 220, 220] },
    headStyles: { fillColor: [245, 245, 245], textColor: [20, 20, 20], fontStyle: "bold" },
    columnStyles: {
      0: { halign: "center", cellWidth: 24 },
      1: { cellWidth: "auto" },
      2: { halign: "right", cellWidth: 35 },
      3: { halign: "right", cellWidth: 35 },
    },
    margin: { left: margin, right: margin },
  });

  type DocWithTable = typeof doc & { lastAutoTable?: { finalY: number } };
  const finalY = (doc as DocWithTable).lastAutoTable?.finalY ?? y + 40;

  // amount = subtotal − discount + VAT; older invoices have discount = VAT = 0.
  const subtotalText = formatMoney(inv.amount, inv.currency);
  const preTaxSubtotal = inv.amount + inv.discountAmount - inv.vatAmount;
  doc.setFontSize(10);
  doc.text("SUBTOTAL", pageW - margin - 50, finalY + 8);
  doc.text(formatMoney(preTaxSubtotal, inv.currency), pageW - margin, finalY + 8, { align: "right" });
  let yTotals = finalY + 14;
  if (inv.discountAmount > 0) {
    doc.text("DISCOUNT", pageW - margin - 50, yTotals);
    doc.text(`-${formatMoney(inv.discountAmount, inv.currency)}`, pageW - margin, yTotals, { align: "right" });
    yTotals += 6;
  }
  if (inv.vatAmount > 0) {
    doc.text("VAT 7%", pageW - margin - 50, yTotals);
    doc.text(formatMoney(inv.vatAmount, inv.currency), pageW - margin, yTotals, { align: "right" });
    yTotals += 6;
  }
  const collected = approvedPaid;
  const intakeInvoice = Boolean(
    inv.case.leadSource || inv.case.jobDescription || inv.case.otherServiceName || inv.case.scheduledAt
  );
  if (intakeInvoice) {
    const depositValue = inv.depositAmount ?? collected;
    doc.text("DEPOSIT", pageW - margin - 50, yTotals);
    doc.text(formatMoney(depositValue, inv.currency), pageW - margin, yTotals, { align: "right" });
    yTotals += 6;
    doc.text("OUTSTANDING", pageW - margin - 50, yTotals);
    doc.text(formatMoney(Math.max(0, inv.amount - collected), inv.currency), pageW - margin, yTotals, {
      align: "right",
    });
    yTotals += 6;
  } else if (inv.depositAmount != null && inv.depositAmount > 0 && inv.depositAmount < inv.amount) {
    const depositText = formatMoney(inv.depositAmount, inv.currency);
    const balanceText = formatMoney(inv.amount - inv.depositAmount, inv.currency);
    doc.text("DEPOSIT DUE NOW", pageW - margin - 50, yTotals);
    doc.text(depositText, pageW - margin, yTotals, { align: "right" });
    yTotals += 6;
    doc.text("BALANCE AFTER DEPOSIT", pageW - margin - 50, yTotals);
    doc.text(balanceText, pageW - margin, yTotals, { align: "right" });
    yTotals += 6;
  }
  doc.text(invoiceTotalLabel(inv.status), pageW - margin - 50, yTotals);
  doc.setFont("helvetica", "bold");
  doc.text(subtotalText, pageW - margin, yTotals, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.text("Thank you for your business!", margin, yTotals + 4);

  // Page 2 - payment details
  doc.addPage();
  const p2w = doc.internal.pageSize.getWidth();
  let p2y = margin;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Payment Details", margin, p2y);
  p2y += 8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(
    inv.status === "paid"
      ? "Payment has already been received for this invoice. Details below are for your records."
      : "Please use one of the methods below and include your invoice reference with payment.",
    margin,
    p2y
  );
  p2y += 8;

  if (thaiQrDataUrl || wiseQrDataUrl) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    if (thaiQrDataUrl) doc.text("Thai QR Payment", margin, p2y);
    if (wiseQrDataUrl) doc.text("Wise", thaiQrDataUrl ? margin + 90 : margin, p2y);
    p2y += 3;
    if (promptPayQrDataUrl) {
      doc.addImage(promptPayQrDataUrl, "PNG", margin, p2y, 62, 62);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(`PromptPay ${formatMoney(amountDueNow, inv.currency)}`, margin, p2y + 68);
    } else if (thaiQrDataUrl) {
      doc.addImage(thaiQrDataUrl, "PNG", margin, p2y, 62, 84);
    }
    if (wiseQrDataUrl) {
      doc.addImage(wiseQrDataUrl, "PNG", thaiQrDataUrl ? margin + 90 : margin, p2y, 62, 62);
    }
    p2y += thaiQrDataUrl ? 90 : 70;
  }

  const wisePayUrl = paymentConfig.wise.payUrl;
  const wiseDetailsText = [
    `Beneficiary: ${textOrDash(paymentSettings.wiseBeneficiary)}`,
    `Wise tag: ${textOrDash(paymentSettings.wiseAccountId)}`,
    `Currency: ${textOrDash(paymentSettings.wiseCurrency)}`,
    wisePayUrl ? `Pay link: ${wisePayUrl}` : null,
    `Details: ${textOrDash(paymentSettings.wiseDetails).replace("[Your invoice reference]", invoiceRef)}`,
    `Note: ${textOrDash(paymentSettings.wiseNote)}`,
  ]
    .filter(Boolean)
    .join("\n");

  autoTable(doc, {
    ...thaiCells,
    startY: p2y,
    theme: "grid",
    styles: { fontSize: 10, cellPadding: 2.3, lineWidth: 0.1, lineColor: [220, 220, 220] },
    headStyles: { fillColor: [245, 245, 245], textColor: [20, 20, 20], fontStyle: "bold" },
    head: [["Method", "Details"]],
    body: [
      ["PromptPay", `ID: ${textOrDash(paymentSettings.promptPayId)}\nReference: ${invoiceRef}\nAmount: ${inv.depositAmount != null && inv.depositAmount > 0 && inv.depositAmount < inv.amount ? formatMoney(inv.depositAmount, inv.currency) + " deposit (total " + subtotalText + ")" : subtotalText}`],
      [
        "Bank Transfer",
        `Bank: ${textOrDash(paymentSettings.bankName)}\nBranch: ${textOrDash(paymentSettings.bankBranch)}\nAccount Name: ${textOrDash(paymentSettings.bankAccountName)}\nAccount Number: ${textOrDash(paymentSettings.bankAccountNumber)}\nReference: ${invoiceRef}\nAmount: ${subtotalText}`,
      ],
      ["Wise", wiseDetailsText],
    ],
    columnStyles: {
      0: { cellWidth: 35, fontStyle: "bold" },
      1: { cellWidth: p2w - margin * 2 - 35 },
    },
    margin: { left: margin, right: margin },
  });

  const p2finalY = (doc as DocWithTable).lastAutoTable?.finalY ?? p2y + 40;
  doc.setFontSize(10);
  doc.text(`Invoice Reference: ${invoiceRef}`, margin, p2finalY + 8);
  doc.text("Please keep this invoice for your records.", margin, p2finalY + 14);

  const filename = `invoice-${invoiceRef.replace(/[^\w.-]+/g, "-")}.pdf`;
  return {
    filename,
    content: Buffer.from(doc.output("arraybuffer")),
    intake: Boolean(inv.case.intakeIdempotencyKey),
  };
}
