import { Prisma, type CaseStatus } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { paymentStanding, caseServiceName, parseDocumentsRequired } from "@/lib/jobs/intake";
import { listAssignablePeople } from "@/data-access/job-intake";
import { logAdminTiming } from "@/lib/admin/perf";
import {
  deriveWorkActions,
  isWorkCenterTab,
  normalizePageSize,
  workCenterSearchOr,
  workCenterTabWhere,
  type WorkActionHint,
  type WorkCenterPageSize,
  type WorkCenterTab,
} from "@/lib/admin/work-center";

const listSelect = {
  id: true,
  caseNumber: true,
  status: true,
  guestName: true,
  guestEmail: true,
  guestPhone: true,
  otherServiceName: true,
  documentsRequired: true,
  dealValue: true,
  updatedAt: true,
  createdAt: true,
  scheduledAt: true,
  user: { select: { id: true, name: true, email: true, phone: true } },
  service: { select: { id: true, name: true } },
  staffAssignments: {
    take: 1,
    orderBy: { assignedAt: "asc" as const },
    select: { user: { select: { id: true, name: true, email: true } } },
  },
  invoices: {
    take: 1,
    orderBy: { createdAt: "desc" as const },
    select: {
      amount: true,
      payments: {
        where: { status: "approved" as const },
        select: { amount: true },
      },
    },
  },
} satisfies Prisma.CaseSelect;

type ListRow = Prisma.CaseGetPayload<{ select: typeof listSelect }>;

export type WorkCenterItem = {
  id: string;
  caseNumber: string;
  status: CaseStatus;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  serviceName: string;
  paymentStatus: "unpaid" | "partial" | "paid";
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

function toWorkItem(row: ListRow, now: Date): WorkCenterItem {
  const invoice = row.invoices[0] ?? null;
  const paidSatang =
    invoice?.payments.reduce((sum, p) => sum + p.amount, 0) ??
    0;
  const totalSatang = invoice?.amount ?? row.dealValue ?? 0;
  const outstandingSatang = Math.max(0, totalSatang - paidSatang);
  const paymentStatus = paymentStanding(totalSatang, paidSatang);
  const assigned = row.staffAssignments[0]?.user ?? null;
  const documents = parseDocumentsRequired(row.documentsRequired);
  const actions = deriveWorkActions({
    status: row.status,
    assignedStaffId: assigned?.id ?? null,
    scheduledAt: row.scheduledAt,
    outstandingSatang,
    paymentStatus,
    documentsRequired: documents,
    now,
  });

  return {
    id: row.id,
    caseNumber: row.caseNumber,
    status: row.status,
    customerName: row.user?.name ?? row.guestName ?? "Customer",
    customerEmail: row.user?.email ?? row.guestEmail ?? "",
    customerPhone: row.user?.phone ?? row.guestPhone ?? "",
    serviceName: caseServiceName(row),
    paymentStatus,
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

function buildWhere(filters: {
  tab: WorkCenterTab;
  search?: string;
  staffId?: string;
  serviceId?: string;
  source?: string;
  dateFrom?: string;
  dateTo?: string;
  now: Date;
}): Prisma.CaseWhereInput {
  const parts: Prisma.CaseWhereInput[] = [workCenterTabWhere(filters.tab, filters.now)];

  if (filters.staffId && filters.staffId !== "all") {
    parts.push({ staffAssignments: { some: { userId: filters.staffId } } });
  }
  if (filters.serviceId && filters.serviceId !== "all") {
    if (filters.serviceId === "other") parts.push({ serviceId: null });
    else parts.push({ serviceId: filters.serviceId });
  }
  if (filters.source && filters.source !== "all") {
    parts.push({ leadSource: filters.source });
  }
  if (filters.dateFrom || filters.dateTo) {
    const createdAt: Prisma.DateTimeFilter = {};
    if (filters.dateFrom) createdAt.gte = new Date(filters.dateFrom);
    if (filters.dateTo) {
      const end = new Date(filters.dateTo);
      end.setHours(23, 59, 59, 999);
      createdAt.lte = end;
    }
    parts.push({ createdAt });
  }

  const searchOr = workCenterSearchOr(filters.search ?? "");
  if (searchOr.length) parts.push({ OR: searchOr });

  return parts.length === 1 ? parts[0]! : { AND: parts };
}

/**
 * Latest-invoice payment standing, matching the badge on each row.
 * Parameterized. Used only when the payment filter is not "all".
 */
async function caseIdsWithPaymentStanding(standing: "unpaid" | "partial" | "paid") {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT c.id
    FROM "Case" c
    LEFT JOIN LATERAL (
      SELECT i.id, i.amount
      FROM invoices i
      WHERE i.case_id = c.id
      ORDER BY i.created_at DESC
      LIMIT 1
    ) inv ON TRUE
    LEFT JOIN LATERAL (
      SELECT COALESCE(SUM(p.amount), 0) AS paid
      FROM "Payment" p
      WHERE inv.id IS NOT NULL
        AND p.invoice_id = inv.id
        AND p.status = 'approved'
    ) pay ON TRUE
    WHERE (
      CASE
        WHEN COALESCE(pay.paid, 0) <= 0 THEN 'unpaid'
        WHEN COALESCE(inv.amount, c.deal_value, 0) > 0
          AND COALESCE(pay.paid, 0) >= COALESCE(inv.amount, c.deal_value, 0) THEN 'paid'
        ELSE 'partial'
      END
    ) = ${standing}
  `;
  return rows.map((row) => row.id);
}

async function queryWorkCenter(filters: {
  tab?: string;
  search?: string;
  staffId?: string;
  serviceId?: string;
  paymentStatus?: "unpaid" | "partial" | "paid" | "all";
  source?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
  now?: Date;
}) {
  const started = Date.now();
  const now = filters.now ?? new Date();
  const tab: WorkCenterTab = isWorkCenterTab(filters.tab) ? filters.tab : "all";
  const page = Math.max(1, filters.page ?? 1);
  const pageSize: WorkCenterPageSize = normalizePageSize(filters.pageSize);
  const paymentStatus = filters.paymentStatus ?? "all";
  const where = buildWhere({
    tab,
    search: filters.search,
    staffId: filters.staffId,
    serviceId: filters.serviceId,
    source: filters.source,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    now,
  });

  let narrowed: Prisma.CaseWhereInput = where;
  if (paymentStatus === "paid" || paymentStatus === "partial" || paymentStatus === "unpaid") {
    const ids = await caseIdsWithPaymentStanding(paymentStatus);
    if (ids.length === 0) {
      logAdminTiming("work-center.list", started, { total: 0, page, pageSize, payment: paymentStatus });
      return { items: [], total: 0, page, pageSize, totalPages: 1, tab };
    }
    narrowed = { AND: [where, { id: { in: ids } }] };
  }

  const orderBy: Prisma.CaseOrderByWithRelationInput[] = [{ updatedAt: "desc" }];

  const [rows, total] = await Promise.all([
    prisma.case.findMany({
      where: narrowed,
      select: listSelect,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.case.count({ where: narrowed }),
  ]);

  const result = {
    items: rows.map((row) => toWorkItem(row, now)),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
    tab,
  };
  logAdminTiming("work-center.list", started, {
    total,
    page,
    pageSize,
    payment: paymentStatus,
  });
  return result;
}

const cachedWorkList = unstable_cache(
  async (key: string) => queryWorkCenter(JSON.parse(key) as Parameters<typeof queryWorkCenter>[0]),
  ["admin-work-center-list-v1"],
  { revalidate: 15, tags: ["admin-work-center"] }
);

export async function listWorkCenter(filters: Parameters<typeof queryWorkCenter>[0]) {
  // Explicit `now` is for deterministic callers; skip the shared cache.
  if (filters.now) return queryWorkCenter(filters);
  const key = JSON.stringify({
    tab: filters.tab ?? "",
    search: (filters.search ?? "").trim(),
    staffId: filters.staffId ?? "",
    serviceId: filters.serviceId ?? "",
    paymentStatus: filters.paymentStatus ?? "all",
    source: filters.source ?? "",
    dateFrom: filters.dateFrom ?? "",
    dateTo: filters.dateTo ?? "",
    page: filters.page ?? 1,
    pageSize: normalizePageSize(filters.pageSize),
  });
  return cachedWorkList(key);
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
