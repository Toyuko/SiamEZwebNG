import type { CaseStatus, InvoiceStatus } from "@prisma/client";
import type { CalendarJobRecord, ManualCalendarEvent } from "@/lib/calendar/schedule";
import type { JobIntakeView } from "@/data-access/job-intake";
import type { PaymentSettings } from "@/lib/payment-settings";
import { toAppAppointmentStatus, toAppInvoiceStatus } from "./status";
import { satangToThb } from "./money";

export { satangToThb, thbToSatang } from "./money";

type StoredLineItemJson = {
  id?: unknown;
  description?: unknown;
  quantity?: unknown;
  unitAmountSatang?: unknown;
  unitAmount?: unknown;
  lineTotalSatang?: unknown;
};

export function serializeCalendarJob(job: CalendarJobRecord) {
  return {
    id: job.caseId,
    caseNumber: job.caseNumber,
    client: {
      name: job.customerName,
      phone: job.customerPhone ?? undefined,
      email: job.customerEmail ?? undefined,
    },
    serviceCategory: inferServiceCategory(job.serviceName),
    serviceLabel: job.serviceName,
    serviceId: job.serviceId,
    scheduledAt: job.start,
    location: job.location ?? job.province ?? "",
    assignedStaffId: job.staffId ?? "",
    assignedStaffName: job.staffName,
    status: toAppAppointmentStatus(job.status),
    caseStatus: job.status,
    notes: job.description ?? undefined,
    invoiceId: job.invoiceId,
    invoiceNumber: job.invoiceNumber,
    totalThb: satangToThb(job.totalSatang),
    depositThb: satangToThb(job.depositSatang),
    documents: job.documents,
    kind: "job" as const,
  };
}

/** Manual admin calendar appointments (Event rows without a Case). */
export function serializeManualEvent(event: ManualCalendarEvent) {
  const serviceName = event.serviceName ?? event.otherServiceName ?? "Appointment";
  return {
    id: event.id,
    caseNumber: `EVT-${event.id.slice(-6).toUpperCase()}`,
    client: {
      name: event.title,
    },
    serviceCategory: inferServiceCategory(serviceName),
    serviceLabel: serviceName,
    serviceId: event.serviceId,
    scheduledAt: event.start,
    location: event.location ?? event.province ?? "",
    assignedStaffId: event.staffId ?? "",
    assignedStaffName: event.staffName ?? "TBD",
    status: "scheduled" as const,
    caseStatus: "confirmed",
    notes: event.description ?? undefined,
    invoiceId: null,
    invoiceNumber: null,
    totalThb: 0,
    depositThb: 0,
    documents: [] as string[],
    kind: "manual_event" as const,
    allDay: event.allDay,
  };
}

export function serializeJob(job: JobIntakeView) {
  return {
    id: job.id,
    caseNumber: job.caseNumber,
    client: {
      name: job.customerName,
      phone: job.customerPhone || undefined,
      email: job.customerEmail || undefined,
    },
    serviceCategory: inferServiceCategory(job.jobType),
    serviceLabel: job.jobType,
    serviceId: job.serviceId,
    scheduledAt: job.scheduledAt,
    location: job.location ?? job.province ?? "",
    assignedStaffId: job.assignedStaff?.id ?? "",
    assignedStaffName: job.assignedStaff?.name ?? job.assignedStaff?.email ?? "TBD",
    status: toAppAppointmentStatus(job.status as CaseStatus),
    caseStatus: job.status,
    notes: job.jobDescription ?? undefined,
    checklistProgress: {} as Record<string, boolean>,
    mediaUris: [] as string[],
    invoiceId: job.invoiceId,
    invoiceNumber: job.invoiceNumber,
    invoiceStatus: job.invoiceStatus,
    totalThb: satangToThb(job.totalSatang),
    depositThb: satangToThb(job.depositSatang),
    paidThb: satangToThb(job.paidSatang),
    outstandingThb: satangToThb(job.outstandingSatang),
    documents: job.documents,
    customerId: job.customer?.id ?? null,
    timeTbd: job.scheduleTimeTbd,
    province: job.province ?? null,
    leadSourceDetail: job.leadSourceDetail ?? null,
  };
}

export function serializeInvoice(row: {
  id: string;
  invoiceNumber: string | null;
  caseId: string;
  userId: string | null;
  amount: number;
  depositAmount: number | null;
  discountAmount: number;
  vatAmount: number;
  status: InvoiceStatus;
  dueDate: Date | null;
  sentAt: Date | null;
  paidAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  lineItems: unknown;
  clientAddress: string | null;
  paymentMethod: string | null;
  case?: {
    id: string;
    guestName: string | null;
    guestPhone: string | null;
    guestEmail: string | null;
    user?: { name: string | null; phone: string | null; email: string } | null;
  } | null;
}) {
  const clientName = row.case?.user?.name ?? row.case?.guestName ?? "Client";
  const clientPhone = row.case?.user?.phone ?? row.case?.guestPhone ?? undefined;
  const clientEmail = row.case?.user?.email ?? row.case?.guestEmail ?? undefined;
  const rawItems = (Array.isArray(row.lineItems) ? row.lineItems : []) as StoredLineItemJson[];
  const lineItems = rawItems.map((item, idx) => {
    const quantity = Number(item.quantity ?? 1);
    const unitAmountSatang = Number(item.unitAmountSatang ?? item.unitAmount ?? 0);
    return {
      id: String(item.id ?? `li-${idx}`),
      description: String(item.description ?? "Service"),
      quantity,
      unitAmountThb: satangToThb(unitAmountSatang),
      lineTotalThb: satangToThb(Number(item.lineTotalSatang ?? Math.round(quantity * unitAmountSatang))),
    };
  });
  // Subtotal before discount and VAT: amount = subtotal − discount + VAT.
  const subtotalSatang = row.amount + row.discountAmount - row.vatAmount;

  const methods: string[] = [];
  if (row.paymentMethod === "qr") methods.push("promptpay");
  else if (row.paymentMethod === "bank") methods.push("kbank", "bangkok_bank");
  else if (row.paymentMethod === "wise") methods.push("wise");
  else methods.push("promptpay", "kbank");

  return {
    id: row.id,
    invoiceNumber: row.invoiceNumber ?? `INV-${row.id.slice(-8).toUpperCase()}`,
    appointmentId: row.caseId,
    client: { name: clientName, phone: clientPhone, email: clientEmail },
    lineItems:
      lineItems.length > 0
        ? lineItems
        : [
            {
              id: "li-total",
              description: "Services",
              quantity: 1,
              unitAmountThb: satangToThb(subtotalSatang),
              lineTotalThb: satangToThb(subtotalSatang),
            },
          ],
    customerId: row.userId,
    subtotalThb: satangToThb(subtotalSatang),
    discountThb: satangToThb(row.discountAmount),
    vatEnabled: row.vatAmount > 0,
    vatThb: satangToThb(row.vatAmount),
    totalThb: satangToThb(row.amount),
    depositThb: row.depositAmount == null ? null : satangToThb(row.depositAmount),
    dueDate: row.dueDate?.toISOString() ?? null,
    sentAt: row.sentAt?.toISOString() ?? null,
    paidAt: row.paidAt?.toISOString() ?? null,
    status: toAppInvoiceStatus(row.status, row.dueDate),
    invoiceStatus: row.status,
    paymentMethods: methods,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    notes: row.clientAddress ?? undefined,
  };
}

export function serializePaymentSettings(settings: PaymentSettings) {
  return {
    promptPayId: settings.promptPayId,
    promptPayName: settings.bankAccountName || "SiamEZ",
    kbankAccountName: settings.bankAccountName,
    kbankAccountNumber: settings.bankAccountNumber,
    bangkokBankAccountName: settings.bankAccountName,
    bangkokBankAccountNumber: settings.bankAccountNumber,
    wiseEmail: settings.wiseAccountId || settings.wiseBeneficiary,
    companyName: settings.bankAccountName || "SiamEZ Co., Ltd.",
    companyAddress: settings.bankBranch || "",
    companyPhone: "",
    companyEmail: "inquiries@siam-ez.com",
    bankName: settings.bankName,
    qrImagePath: settings.qrImagePath,
    wiseBeneficiary: settings.wiseBeneficiary,
    wiseDetails: settings.wiseDetails,
    wiseNote: settings.wiseNote,
    wiseCurrency: settings.wiseCurrency,
  };
}

export function serializeExpense(row: {
  id: string;
  amount: number;
  category: string;
  description: string;
  caseId: string | null;
  receiptDocumentId: string | null;
  createdAt: Date;
  createdById: string | null;
  receiptDocument?: { storageKey: string } | null;
}) {
  return {
    id: row.id,
    amountThb: satangToThb(row.amount),
    category: mapExpenseCategory(row.category),
    description: row.description,
    appointmentId: row.caseId ?? undefined,
    receiptUri: row.receiptDocument?.storageKey ?? undefined,
    createdAt: row.createdAt.toISOString(),
    createdBy: row.createdById ?? "",
  };
}

function mapExpenseCategory(category: string): string {
  const c = category.toLowerCase();
  if (c.includes("toll") || c.includes("expressway")) return "toll";
  if (c.includes("print") || c.includes("copy")) return "printing";
  if (c.includes("grab") || c.includes("taxi") || c.includes("transport")) return "transport";
  if (c.includes("gov") || c.includes("dlt") || c.includes("fee") || c.includes("duty")) return "gov_fee";
  return "other";
}

function inferServiceCategory(serviceName: string): string {
  const n = serviceName.toLowerCase();
  if (n.includes("driver") || n.includes("license") || n.includes("ใบขับ")) return "drivers_license";
  if (n.includes("transfer") || n.includes("registration") || n.includes("plate") || n.includes("tax"))
    return "vehicle_registration";
  if (n.includes("buy") || n.includes("sell") || n.includes("export") || n.includes("vehicle find"))
    return "vehicle_trade";
  if (n.includes("translat") || n.includes("legaliz") || n.includes("notar")) return "translation";
  if (n.includes("marriage") || n.includes("visa") || n.includes("police") || n.includes("concierge"))
    return "marriage_visa";
  return "other";
}
