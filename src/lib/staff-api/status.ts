import type { CaseStatus, InvoiceStatus } from "@prisma/client";

/** Mobile UI statuses (simplified field palette). */
export type AppAppointmentStatus = "scheduled" | "in_progress" | "completed" | "cancelled";
export type AppInvoiceStatus = "draft" | "sent" | "paid";

const SCHEDULED: CaseStatus[] = [
  "new",
  "under_review",
  "quoted",
  "custom_quote_required",
  "awaiting_payment",
  "awaiting_initial_payment",
  "initial_payment_paid",
  "paid",
  "confirmed",
  "pending_docs",
];

const IN_PROGRESS: CaseStatus[] = ["in_progress", "milestone_due"];
const COMPLETED: CaseStatus[] = ["completed"];
const CANCELLED: CaseStatus[] = ["cancelled", "refund_pending", "refunded"];

export function toAppAppointmentStatus(status: CaseStatus): AppAppointmentStatus {
  if (IN_PROGRESS.includes(status)) return "in_progress";
  if (COMPLETED.includes(status)) return "completed";
  if (CANCELLED.includes(status)) return "cancelled";
  return "scheduled";
}

/** Map a mobile status toggle to a concrete CaseStatus for transitions. */
export function fromAppAppointmentStatus(status: string): CaseStatus {
  const normalized = status.trim().toLowerCase();
  if (normalized === "in_progress") return "in_progress";
  if (normalized === "completed") return "completed";
  if (normalized === "cancelled") return "cancelled";
  if (normalized === "scheduled" || normalized === "confirmed") return "confirmed";
  // Allow raw CaseStatus passthrough from advanced clients
  return normalized as CaseStatus;
}

export function toAppInvoiceStatus(status: InvoiceStatus, dueDate?: Date | null): AppInvoiceStatus {
  if (status === "paid") return "paid";
  if (status === "draft") return "draft";
  // unpaid / pending_verification / rejected → "sent" for mobile filters
  if (status === "unpaid" || status === "pending_verification") return "sent";
  if (status === "rejected") return "draft";
  void dueDate;
  return "sent";
}

export function fromAppInvoiceStatus(status: string): InvoiceStatus {
  const normalized = status.trim().toLowerCase();
  if (normalized === "paid") return "paid";
  if (normalized === "draft") return "draft";
  if (normalized === "sent" || normalized === "unpaid") return "unpaid";
  return normalized as InvoiceStatus;
}

export { SCHEDULED, IN_PROGRESS, COMPLETED, CANCELLED };
