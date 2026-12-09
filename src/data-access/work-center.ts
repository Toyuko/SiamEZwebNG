import type { CaseStatus } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { paymentStanding, caseServiceName, parseDocumentsRequired } from "@/lib/jobs/intake";
import { listAssignablePeople } from "@/data-access/job-intake";
import { logAdminTiming } from "@/lib/admin/perf";
import {
  WORK_CENTER_TABS,
  deriveDepositState,
  deriveWorkActions,
  derivePaymentDisplay,
  deriveWorkStage,
  parseWorkCenterQuery,
  serializeWorkCenterQuery,
  workCenterTabWhere,
  type PaymentDisplay,
  type WorkActionHint,
  type WorkCenterPageSize,
  type WorkCenterQuery,
  type WorkCenterTab,
  type WorkCenterMoneySummary,
  type WorkCenterTabCounts,
  type WorkStage,
} from "@/lib/admin/work-center";
import {
  countSql,
  listSql,
  tabCountsSql,
  type WorkCenterSqlRow,
} from "@/data-access/work-center-sql";

export type WorkCenterItem = {
  id: string;
  caseNumber: string;
  /** Raw case status (used by the row menu and shown as a tooltip). */
  status: CaseStatus;
  /** Workflow stage shown in the Status column. Never a payment state. */
  stage: WorkStage;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  serviceName: string;
  /** Payment standing of the latest invoice (unchanged meaning; drives the payment filter). */
  paymentStatus: "unpaid" | "partial" | "paid";
  /** What the Payment column shows; adds "not_billed" and "void" (cancelled). */
  paymentDisplay: PaymentDisplay;
  /** Amount staff should chase. Zero on cancelled / refunded work. */
  dueSatang: number;
  /** Deposit asked for on the latest invoice, if any (satang). */
  depositSatang: number | null;
  /** Whether that deposit is still due, already covered, or not relevant. */
  depositState: "none" | "due" | "paid";
  /** Payments submitted by the customer but not yet approved by staff (satang). */
  pendingSatang: number;
  outstandingSatang: number;
  paidSatang: number;
  totalSatang: number;
  assignedStaff: { id: string; name: string | null; email: string } | null;
  updatedAt: string;
  createdAt: string;
  scheduledAt: string | null;
  actions: WorkActionHint[];
  primaryAction: string | null;
};

export type WorkCenterListResult = {
  items: WorkCenterItem[];
  total: number;
  page: number;
  pageSize: WorkCenterPageSize;
  totalPages: number;
  tab: WorkCenterTab;
  counts: WorkCenterTabCounts;
  summary: WorkCenterMoneySummary;
};

function toNumber(value: bigint | number | null | undefined): number {
  return value == null ? 0 : Number(value);
}

export function toWorkItem(row: WorkCenterSqlRow, now: Date): WorkCenterItem {
  const paidSatang = toNumber(row.paidSatang);
  const totalSatang = row.invoiceAmount ?? row.dealValue ?? 0;
  const outstandingSatang = Math.max(0, totalSatang - paidSatang);
  const paymentStatus = paymentStanding(totalSatang, paidSatang);
  const payment = derivePaymentDisplay({ status: row.status, totalSatang, paidSatang });
  const depositSatang = row.depositAmount ?? null;
  const assigned = row.staffId
    ? { id: row.staffId, name: row.staffName, email: row.staffEmail ?? "" }
    : null;
  const actions = deriveWorkActions({
    status: row.status,
    assignedStaffId: assigned?.id ?? null,
    scheduledAt: row.scheduledAt,
    outstandingSatang,
    paymentStatus,
    documentsRequired: parseDocumentsRequired(row.documentsRequired),
    now,
  });

  return {
    id: row.id,
    caseNumber: row.caseNumber,
    status: row.status,
    stage: deriveWorkStage(row.status, row.scheduledAt),
    customerName: row.userName ?? row.guestName ?? "Customer",
    customerEmail: row.userEmail ?? row.guestEmail ?? "",
    customerPhone: row.userPhone ?? row.guestPhone ?? "",
    serviceName: caseServiceName({
      service: row.serviceName ? { name: row.serviceName } : null,
      otherServiceName: row.otherServiceName,
    }),
    paymentStatus,
    paymentDisplay: payment.state,
    dueSatang: payment.dueSatang,
    depositSatang,
    depositState: deriveDepositState({
      status: row.status,
      depositSatang,
      paidSatang,
      dueSatang: payment.dueSatang,
    }),
    pendingSatang: toNumber(row.pendingSatang),
    outstandingSatang,
    paidSatang,
    totalSatang,
    assignedStaff: assigned,
    updatedAt: row.updatedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    scheduledAt: row.scheduledAt?.toISOString() ?? null,
    actions,
    primaryAction: actions[0]?.label ?? null,
  };
}

type ListInput = Partial<WorkCenterQuery> & { now?: Date };

/** Fill defaults the same way the URL parser does, so callers can pass partial filters. */
function normalizeQuery(input: ListInput): WorkCenterQuery {
  const asParams: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "now" || value == null) continue;
    asParams[key] = String(value);
  }
  return parseWorkCenterQuery(asParams);
}

async function queryTabCounts(
  query: WorkCenterQuery,
  now: Date
): Promise<{ counts: WorkCenterTabCounts; summary: WorkCenterMoneySummary }> {
  const [row] = await prisma.$queryRaw<
    (Record<WorkCenterTab, bigint> & Record<keyof WorkCenterMoneySummary, bigint>)[]
  >(tabCountsSql(query, now));
  const counts = {} as WorkCenterTabCounts;
  for (const tab of WORK_CENTER_TABS) counts[tab.id] = toNumber(row?.[tab.id]);
  return {
    counts,
    summary: {
      bookedSatang: toNumber(row?.bookedSatang),
      collectedSatang: toNumber(row?.collectedSatang),
      outstandingSatang: toNumber(row?.outstandingSatang),
      pendingSatang: toNumber(row?.pendingSatang),
    },
  };
}

/**
 * Two statements, run in parallel: the page (rows + filtered total) and every tab count.
 * Previously 7-8 sequential Prisma round trips plus a full-table ID scan for payment filters.
 */
async function queryWorkCenter(input: ListInput): Promise<WorkCenterListResult> {
  const started = Date.now();
  const now = input.now ?? new Date();
  const query = normalizeQuery(input);

  const [rows, { counts, summary }] = await Promise.all([
    prisma.$queryRaw<WorkCenterSqlRow[]>(listSql(query, now)),
    queryTabCounts(query, now),
  ]);

  let total = toNumber(rows[0]?.total);
  if (rows.length === 0 && query.page > 1) {
    const [row] = await prisma.$queryRaw<{ total: bigint }[]>(countSql(query, now));
    total = toNumber(row?.total);
  }

  const result: WorkCenterListResult = {
    items: rows.map((row) => toWorkItem(row, now)),
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
    tab: query.tab,
    counts,
    summary,
  };
  logAdminTiming("work-center.list", started, {
    total,
    page: query.page,
    pageSize: query.pageSize,
    payment: query.paymentStatus,
    sort: query.sort,
  });
  return result;
}

const cachedWorkList = unstable_cache(
  async (key: string) => queryWorkCenter(parseWorkCenterQuery(Object.fromEntries(new URLSearchParams(key)))),
  // Bump when the result shape changes so old cached entries are not served.
  ["admin-work-center-list-v3"],
  { revalidate: 15, tags: ["admin-work-center"] }
);

export async function listWorkCenter(filters: ListInput): Promise<WorkCenterListResult> {
  // Explicit `now` is for deterministic callers (tests, benchmarks); skip the shared cache.
  if (filters.now) return queryWorkCenter(filters);
  // Canonical query string: equivalent filters share one cache entry.
  return cachedWorkList(serializeWorkCenterQuery(normalizeQuery(filters)));
}

const loadFilterOptions = unstable_cache(
  async () => {
    const [services, staff] = await Promise.all([
      prisma.service.findMany({
        where: { active: true },
        select: { id: true, name: true },
        orderBy: { sortOrder: "asc" },
      }),
      listAssignablePeople(),
    ]);
    return { services, staff };
  },
  ["work-center-filter-options-v1"],
  { revalidate: 60, tags: ["admin-work-center-options"] }
);

/** Service and staff dropdowns. Cached separately from the case list. */
export function getWorkCenterFilterOptions() {
  return loadFilterOptions();
}

/** Cheap operational counts for dashboard / Work Center header (no full scans). */
async function loadWorkCenterSnapshot(now = new Date()) {
  // Bangkok calendar day bounds in UTC
  const bangkokParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = Number(bangkokParts.find((p) => p.type === "year")?.value);
  const m = Number(bangkokParts.find((p) => p.type === "month")?.value);
  const d = Number(bangkokParts.find((p) => p.type === "day")?.value);
  const todayStart = new Date(Date.UTC(y, m - 1, d, -7, 0, 0, 0)); // UTC+7 midnight
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

  const [active, needsAction, awaitingPayment, todayAppointments] = await Promise.all([
    prisma.case.count({
      where: { status: { notIn: ["completed", "cancelled", "refunded"] } },
    }),
    prisma.case.count({ where: workCenterTabWhere("needs_action", now) }),
    prisma.case.count({ where: workCenterTabWhere("awaiting_payment", now) }),
    prisma.case.count({
      where: {
        status: { notIn: ["completed", "cancelled", "refunded"] },
        scheduledAt: { gte: todayStart, lt: todayEnd },
      },
    }),
  ]);

  return { active, needsAction, awaitingPayment, todayAppointments };
}

/** Short-lived cache for dashboard/work-center metric chips. */
export const getWorkCenterSnapshot = unstable_cache(
  async () => loadWorkCenterSnapshot(),
  ["admin-work-center-snapshot"],
  { revalidate: 30, tags: ["admin-dashboard", "admin-work-center"] }
);
