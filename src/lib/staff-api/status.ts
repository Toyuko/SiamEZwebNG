import { CaseStatus, type InvoiceStatus } from "@prisma/client";
import { StaffValidationError } from "@/lib/staff-api/schemas";

/** Mobile UI statuses (simplified field palette). */
export type AppAppointmentStatus = "scheduled" | "in_progress" | "completed" | "cancelled";
export type AppInvoiceStatus = "draft" | "sent" | "paid" | "overdue";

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

const CASE_STATUSES = new Set<string>(Object.values(CaseStatus));

/**
 * Maps a mobile status (or a raw CaseStatus) to a CaseStatus. Unknown values throw a
 * validation error instead of reaching the database.
 */
export function fromAppAppointmentStatus(status: string): CaseStatus {
  const normalized = status.trim().toLowerCase();
  if (normalized === "scheduled") return "confirmed";
  if (CASE_STATUSES.has(normalized)) return normalized as CaseStatus;
  throw new StaffValidationError("Unknown status", { status: "Unknown status" });
}

/** "overdue" is derived: sent (unpaid) with a due date before now. */
export function toAppInvoiceStatus(
  status: InvoiceStatus,
  dueDate?: Date | null,
  now: Date = new Date(),
): AppInvoiceStatus {
  if (status === "paid") return "paid";
  if (status === "draft" || status === "rejected") return "draft";
  // A customer slip is waiting for staff review: not overdue while that is pending.
  if (status === "pending_verification") return "sent";
  if (dueDate && dueDate.getTime() < now.getTime()) return "overdue";
  return "sent";
}

export { SCHEDULED, IN_PROGRESS, COMPLETED, CANCELLED };
