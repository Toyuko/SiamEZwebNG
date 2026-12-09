import type { CaseStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { CASE_STATUS_LABELS } from "@/lib/domain/case-status";

/** Work Center search waits this long after the last keystroke before querying. */
export const WORK_CENTER_SEARCH_DEBOUNCE_MS = 300;

export const WORK_CENTER_PAGE_SIZES = [25, 50, 100] as const;
export type WorkCenterPageSize = (typeof WORK_CENTER_PAGE_SIZES)[number];

const DESTRUCTIVE_CASE_STATUSES = ["cancelled", "refunded", "refund_pending"] as const;

export function isDestructiveCaseStatus(status: string): boolean {
  return (DESTRUCTIVE_CASE_STATUSES as readonly string[]).includes(status);
}

export function normalizePageSize(value: unknown): WorkCenterPageSize {
  const n = typeof value === "number" ? value : Number(value);
  if (n === 50 || n === 100) return n;
  return 25;
}

/** Payment filter. "outstanding" = money still due on a live job (unpaid or partial, priced). */
export type WorkCenterPaymentFilter = "unpaid" | "partial" | "paid" | "outstanding" | "all";
const PAYMENT_FILTERS: WorkCenterPaymentFilter[] = ["unpaid", "partial", "paid", "outstanding"];

export const WORK_CENTER_SORTS = [
  "updated",
  "created",
  "scheduled",
  "caseNumber",
  "customer",
  "service",
  "due",
] as const;
export type WorkCenterSort = (typeof WORK_CENTER_SORTS)[number];
export type WorkCenterSortDir = "asc" | "desc";

/** Direction a column sorts in when first clicked. Dates and money start newest/largest first. */
export function defaultSortDir(sort: WorkCenterSort): WorkCenterSortDir {
  return sort === "updated" || sort === "created" || sort === "due" ? "desc" : "asc";
}

export function isWorkCenterSort(value: unknown): value is WorkCenterSort {
  return typeof value === "string" && (WORK_CENTER_SORTS as readonly string[]).includes(value);
}

export type WorkCenterQuery = {
  tab: WorkCenterTab;
  search: string;
  staffId: string;
  serviceId: string;
  paymentStatus: WorkCenterPaymentFilter;
  /** Quick filter: only live work with nobody assigned. */
  assigned: "all" | "unassigned";
  source: string;
  dateFrom: string;
  dateTo: string;
  sort: WorkCenterSort;
  dir: WorkCenterSortDir;
  page: number;
  pageSize: WorkCenterPageSize;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Parse untrusted URL / API params into a safe, fully-defaulted query. */
export function parseWorkCenterQuery(
  params: Record<string, string | undefined | null>
): WorkCenterQuery {
  const payment = params.paymentStatus ?? undefined;
  const paymentStatus = PAYMENT_FILTERS.includes(payment as WorkCenterPaymentFilter)
    ? (payment as WorkCenterPaymentFilter)
    : "all";
  const tab = params.tab ?? undefined;
  const sort: WorkCenterSort = isWorkCenterSort(params.sort) ? params.sort : "updated";
  const dir: WorkCenterSortDir =
    params.dir === "asc" || params.dir === "desc" ? params.dir : defaultSortDir(sort);
  const id = (value: string | undefined | null) =>
    value && value !== "all" && ID_RE.test(value) ? value : "all";
  const page = Math.floor(Number(params.page));
  return {
    tab: isWorkCenterTab(tab) ? tab : "all",
    search: (params.search ?? "").trim().slice(0, 80),
    staffId: id(params.staffId),
    serviceId: id(params.serviceId),
    paymentStatus,
    assigned: params.assigned === "unassigned" ? "unassigned" : "all",
    source: params.source && params.source !== "all" ? params.source.slice(0, 40) : "all",
    dateFrom: params.dateFrom && DATE_RE.test(params.dateFrom) ? params.dateFrom : "",
    dateTo: params.dateTo && DATE_RE.test(params.dateTo) ? params.dateTo : "",
    sort,
    dir,
    page: Number.isFinite(page) && page > 1 ? Math.min(page, 10_000) : 1,
    pageSize: normalizePageSize(params.pageSize),
  };
}

/** Stable query string shared by the page URL and the list API. Omits defaults. */
export function serializeWorkCenterQuery(query: WorkCenterQuery): string {
  const params = new URLSearchParams();
  if (query.tab !== "all") params.set("tab", query.tab);
  if (query.search) params.set("search", query.search);
  if (query.staffId !== "all") params.set("staffId", query.staffId);
  if (query.serviceId !== "all") params.set("serviceId", query.serviceId);
  if (query.paymentStatus !== "all") params.set("paymentStatus", query.paymentStatus);
  if (query.assigned !== "all") params.set("assigned", query.assigned);
  if (query.source !== "all") params.set("source", query.source);
  if (query.dateFrom) params.set("dateFrom", query.dateFrom);
  if (query.dateTo) params.set("dateTo", query.dateTo);
  if (query.sort !== "updated") params.set("sort", query.sort);
  if (query.dir !== defaultSortDir(query.sort)) params.set("dir", query.dir);
  if (query.page > 1) params.set("page", String(query.page));
  if (query.pageSize !== 25) params.set("pageSize", String(query.pageSize));
  return params.toString();
}

/** Prisma form of the Work Center search fields. The list itself uses `searchCondition` (SQL). */
export function workCenterSearchOr(term: string): Prisma.CaseWhereInput[] {
  const q = term.trim().slice(0, 80);
  if (!q) return [];
  const or: Prisma.CaseWhereInput[] = [
    { caseNumber: { contains: q, mode: "insensitive" } },
    { guestName: { contains: q, mode: "insensitive" } },
    { guestEmail: { contains: q, mode: "insensitive" } },
    { guestPhone: { contains: q, mode: "insensitive" } },
    { otherServiceName: { contains: q, mode: "insensitive" } },
    { user: { name: { contains: q, mode: "insensitive" } } },
    { user: { email: { contains: q, mode: "insensitive" } } },
    { user: { phone: { contains: q, mode: "insensitive" } } },
    { service: { name: { contains: q, mode: "insensitive" } } },
    {
      staffAssignments: {
        some: {
          user: {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          },
        },
      },
    },
  ];
  const digits = q.replace(/\D/g, "");
  if (digits.length >= 3 && digits !== q) {
    or.push({ guestPhone: { contains: digits } });
    or.push({ user: { phone: { contains: digits } } });
  }
  if (/^[a-z0-9]{20,}$/i.test(q)) {
    or.push({ id: q });
  }
  return or;
}

/** High-level Work Center tabs — views over the same Case dataset. */
export type WorkCenterTab =
  | "all"
  | "needs_action"
  | "in_progress"
  | "awaiting_customer"
  | "awaiting_payment"
  | "completed"
  | "cancelled";

export const WORK_CENTER_TABS: { id: WorkCenterTab; label: string }[] = [
  { id: "all", label: "All Work" },
  { id: "needs_action", label: "Needs Action" },
  { id: "in_progress", label: "In Progress" },
  { id: "awaiting_customer", label: "Awaiting Customer" },
  { id: "awaiting_payment", label: "Awaiting Payment" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

export type WorkCenterTabCounts = Record<WorkCenterTab, number>;

export const CLOSED: CaseStatus[] = ["completed", "cancelled", "refunded"];

export const AWAITING_PAYMENT: CaseStatus[] = [
  "awaiting_payment",
  "awaiting_initial_payment",
  "milestone_due",
];

export const AWAITING_CUSTOMER: CaseStatus[] = [
  "pending_docs",
  "quoted",
  "custom_quote_required",
  "under_review",
];

export const IN_PROGRESS: CaseStatus[] = [
  "in_progress",
  "confirmed",
  "paid",
  "initial_payment_paid",
];

export const CANCELLED: CaseStatus[] = ["cancelled", "refunded"];

/** Statuses where a booked job is moving (paid or confirmed) and should have an appointment. */
export const SCHEDULABLE: CaseStatus[] = ["paid", "confirmed", "in_progress", "initial_payment_paid"];

export const NEEDS_ACTION_STATUSES: CaseStatus[] = [
  "new",
  "under_review",
  "pending_docs",
  "awaiting_payment",
  "awaiting_initial_payment",
  "milestone_due",
  "custom_quote_required",
  "quoted",
  "refund_pending",
];

export function isWorkCenterTab(value: string | undefined): value is WorkCenterTab {
  return WORK_CENTER_TABS.some((tab) => tab.id === value);
}

/**
 * Map a Work Center tab to a Prisma Case where clause (used by dashboard counts).
 * The list uses the SQL twin in `data-access/work-center-sql.ts`; keep both in step.
 */
export function workCenterTabWhere(
  tab: WorkCenterTab,
  now = new Date()
): Prisma.CaseWhereInput {
  switch (tab) {
    case "all":
      return {};
    case "in_progress":
      return { status: { in: IN_PROGRESS } };
    case "awaiting_customer":
      return { status: { in: AWAITING_CUSTOMER } };
    case "awaiting_payment":
      return { status: { in: AWAITING_PAYMENT } };
    case "completed":
      return { status: "completed" };
    case "cancelled":
      return { status: { in: CANCELLED } };
    case "needs_action":
      return {
        OR: [
          { status: { in: NEEDS_ACTION_STATUSES } },
          {
            AND: [
              { status: { notIn: CLOSED } },
              { staffAssignments: { none: {} } },
            ],
          },
          {
            AND: [
              { status: { in: SCHEDULABLE } },
              { scheduledAt: null },
            ],
          },
          {
            AND: [
              { status: { notIn: CLOSED } },
              { scheduledAt: { lt: now } },
            ],
          },
        ],
      };
    default:
      return {};
  }
}

export type WorkActionHint = {
  code: string;
  label: string;
  tone: "danger" | "warning" | "info";
};

type ActionInput = {
  status: CaseStatus;
  assignedStaffId: string | null;
  scheduledAt: Date | string | null;
  outstandingSatang: number;
  paymentStatus: string;
  documentsRequired: string[];
  now?: Date;
};

/** Plain-language reasons a work item needs attention. */
export function deriveWorkActions(input: ActionInput): WorkActionHint[] {
  const now = input.now ?? new Date();
  const actions: WorkActionHint[] = [];
  const scheduled =
    input.scheduledAt == null
      ? null
      : typeof input.scheduledAt === "string"
        ? new Date(input.scheduledAt)
        : input.scheduledAt;

  if (!input.assignedStaffId && !CLOSED.includes(input.status)) {
    actions.push({ code: "unassigned", label: "Assign staff", tone: "warning" });
  }

  if (input.status === "pending_docs") {
    actions.push({ code: "docs", label: "Waiting for documents", tone: "warning" });
  } else if (input.documentsRequired.length > 0 && input.status === "new") {
    actions.push({ code: "docs_checklist", label: "Documents checklist pending", tone: "info" });
  }

  if (AWAITING_PAYMENT.includes(input.status) || input.outstandingSatang > 0) {
    if (input.paymentStatus !== "paid" && !CLOSED.includes(input.status)) {
      const baht = Math.round(input.outstandingSatang / 100).toLocaleString("en-US");
      actions.push({
        code: "payment",
        label:
          input.outstandingSatang > 0
            ? `Payment outstanding ฿${baht}`
            : "Awaiting payment",
        tone: "danger",
      });
    }
  }

  if (SCHEDULABLE.includes(input.status) && !scheduled) {
    actions.push({
      code: "schedule",
      label: "Appointment not scheduled",
      tone: "warning",
    });
  }

  if (scheduled && scheduled.getTime() < now.getTime() && !CLOSED.includes(input.status)) {
    actions.push({ code: "overdue", label: "Appointment overdue", tone: "danger" });
  }

  if (input.status === "new" || input.status === "under_review") {
    actions.push({ code: "review", label: "Needs review", tone: "info" });
  }

  if (input.status === "refund_pending") {
    actions.push({ code: "refund", label: "Refund pending", tone: "danger" });
  }

  if (input.status === "quoted" || input.status === "custom_quote_required") {
    actions.push({
      code: "quote",
      label:
        input.status === "custom_quote_required"
          ? "Custom quote required"
          : "Waiting on customer quote response",
      tone: "warning",
    });
  }

  // De-dupe by code while preserving order
  const seen = new Set<string>();
  return actions.filter((a) => {
    if (seen.has(a.code)) return false;
    seen.add(a.code);
    return true;
  });
}

/**
 * Workflow stage shown in the Status column. Payment lives in its own column, so
 * "paid" / "initial_payment_paid" never appear here: a paid job is either waiting to be
 * scheduled, scheduled, or in progress. The raw case status stays available as a tooltip.
 */
export type WorkStage =
  | "review"
  | "awaiting_customer"
  | "awaiting_payment"
  | "to_schedule"
  | "scheduled"
  | "in_progress"
  | "refund_pending"
  | "completed"
  | "cancelled";

export function deriveWorkStage(status: CaseStatus, scheduledAt: Date | string | null): WorkStage {
  switch (status) {
    case "new":
    case "under_review":
      return "review";
    case "pending_docs":
    case "quoted":
    case "custom_quote_required":
      return "awaiting_customer";
    case "awaiting_payment":
    case "awaiting_initial_payment":
    case "milestone_due":
      return "awaiting_payment";
    case "refund_pending":
      return "refund_pending";
    case "completed":
      return "completed";
    case "cancelled":
    case "refunded":
      return "cancelled";
    case "in_progress":
      return scheduledAt ? "in_progress" : "to_schedule";
    case "paid":
    case "initial_payment_paid":
    case "confirmed":
      return scheduledAt ? "scheduled" : "to_schedule";
    default:
      return "review";
  }
}

export type WorkTone = "green" | "yellow" | "blue" | "red" | "grey";

export const WORK_STAGE_TONE: Record<WorkStage, WorkTone> = {
  review: "yellow",
  awaiting_customer: "yellow",
  awaiting_payment: "yellow",
  to_schedule: "blue",
  scheduled: "blue",
  in_progress: "blue",
  refund_pending: "red",
  completed: "green",
  cancelled: "grey",
};

/** What the Payment column shows. "void" = cancelled with nothing paid; "not_billed" = no price yet. */
export type PaymentDisplay = "paid" | "partial" | "unpaid" | "not_billed" | "void";

export function derivePaymentDisplay(input: {
  status: CaseStatus;
  totalSatang: number;
  paidSatang: number;
}): { state: PaymentDisplay; dueSatang: number } {
  const cancelled = CANCELLED.includes(input.status);
  const paid = Math.max(0, input.paidSatang);
  const total = Math.max(0, input.totalSatang);
  if (cancelled) {
    // Nothing is chased on a cancelled job, so never show an amount due.
    if (paid <= 0) return { state: "void", dueSatang: 0 };
    return { state: total > 0 && paid < total ? "partial" : "paid", dueSatang: 0 };
  }
  if (total <= 0 && paid <= 0) return { state: "not_billed", dueSatang: 0 };
  if (paid <= 0) return { state: "unpaid", dueSatang: total };
  if (total > 0 && paid < total) return { state: "partial", dueSatang: total - paid };
  return { state: "paid", dueSatang: 0 };
}

/**
 * Deposit progress for invoices that ask for a deposit first.
 * "none" = no deposit set, or the job is cancelled / fully paid (nothing to show).
 */
export function deriveDepositState(input: {
  status: CaseStatus;
  depositSatang: number | null;
  paidSatang: number;
  dueSatang: number;
}): "none" | "due" | "paid" {
  if (!input.depositSatang || input.depositSatang <= 0) return "none";
  if (CANCELLED.includes(input.status) || input.dueSatang <= 0) return "none";
  return input.paidSatang >= input.depositSatang ? "paid" : "due";
}

/** Money totals for what the list currently shows (cancelled / refunded excluded). */
export type WorkCenterMoneySummary = {
  bookedSatang: number;
  collectedSatang: number;
  outstandingSatang: number;
  pendingSatang: number;
};

const BANGKOK = "Asia/Bangkok";

function bangkokYear(date: Date): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: BANGKOK, year: "numeric" }).format(date)
  );
}

/**
 * Short Asia/Bangkok date-time for list cells, e.g. "09 Dec, 17:20".
 * Adds the year when it differs from the current Bangkok year. Always Gregorian so the
 * year matches Work IDs (SE-2026-…). Same output on server and client (no hydration drift).
 */
export function formatWorkDateTime(
  iso: string | Date,
  options: { locale?: string; now?: Date } = {}
): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return "—";
  const now = options.now ?? new Date();
  const showYear = bangkokYear(date) !== bangkokYear(now);
  const locale = options.locale === "th" ? "th-TH-u-ca-gregory" : "en-GB";
  return new Intl.DateTimeFormat(locale, {
    timeZone: BANGKOK,
    day: "2-digit",
    month: "short",
    ...(showYear ? { year: "numeric" as const } : {}),
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

export function workStatusLabel(status: CaseStatus, locale: "en" | "th" = "en"): string {
  return CASE_STATUS_LABELS[status]?.[locale] ?? status;
}

/** Accessible badge tone for Work Center status chips. */
export function workStatusTone(status: CaseStatus): WorkTone {
  if (status === "completed" || status === "paid" || status === "initial_payment_paid") {
    return "green";
  }
  if (
    status === "awaiting_payment" ||
    status === "awaiting_initial_payment" ||
    status === "pending_docs" ||
    status === "quoted" ||
    status === "custom_quote_required" ||
    status === "under_review" ||
    status === "new" ||
    status === "milestone_due"
  ) {
    return "yellow";
  }
  if (status === "in_progress" || status === "confirmed") {
    return "blue";
  }
  if (status === "cancelled" || status === "refunded" || status === "refund_pending") {
    return status === "refund_pending" ? "red" : "grey";
  }
  return "blue";
}

export const WORK_STATUS_TONE_CLASS: Record<WorkTone, string> = {
  green: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200",
  yellow: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",
  blue: "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-200",
  red: "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200",
  grey: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

export const PAYMENT_TONE_CLASS: Record<PaymentDisplay, string> = {
  paid: "bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200",
  partial: "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200",
  unpaid: "bg-red-100 text-red-900 dark:bg-red-900/40 dark:text-red-200",
  not_billed: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  void: "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400",
};
