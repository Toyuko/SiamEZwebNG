/**
 * SQL for the Work Center list and tab counts.
 *
 * Why raw SQL: Prisma 6 (without `relationJoins`) turns the list into ~8 sequential round
 * trips, and its nested `take: 1` on invoices / staff assignments has no LIMIT in SQL, so it
 * loads every invoice, payment and assignment for the page and trims them in memory. Payment
 * standing is also computed, not stored, so filtering or sorting by it needs SQL anyway.
 *
 * This module only builds `Prisma.Sql` fragments (all values are bound parameters), so it is
 * unit-testable without a database. Tab rules mirror `workCenterTabWhere` in
 * `lib/admin/work-center.ts` and reuse the same status lists.
 */
import { Prisma, type CaseStatus } from "@prisma/client";
import {
  AWAITING_CUSTOMER,
  AWAITING_PAYMENT,
  CANCELLED,
  CLOSED,
  IN_PROGRESS,
  NEEDS_ACTION_STATUSES,
  SCHEDULABLE,
  WORK_CENTER_TABS,
  type WorkCenterQuery,
  type WorkCenterSort,
  type WorkCenterTab,
} from "@/lib/admin/work-center";

const { sql, join, empty } = Prisma;

function statusIn(statuses: readonly CaseStatus[]): Prisma.Sql {
  return sql`c.status::text IN (${join(statuses as CaseStatus[])})`;
}

function statusNotIn(statuses: readonly CaseStatus[]): Prisma.Sql {
  return sql`c.status::text NOT IN (${join(statuses as CaseStatus[])})`;
}

const NO_ASSIGNMENT = sql`NOT EXISTS (SELECT 1 FROM staff_assignments sa0 WHERE sa0.case_id = c.id)`;

/** SQL twin of `workCenterTabWhere`. Returns TRUE for "all". */
export function tabCondition(tab: WorkCenterTab, now: Date): Prisma.Sql {
  switch (tab) {
    case "in_progress":
      return statusIn(IN_PROGRESS);
    case "awaiting_customer":
      return statusIn(AWAITING_CUSTOMER);
    case "awaiting_payment":
      return statusIn(AWAITING_PAYMENT);
    case "completed":
      return sql`c.status::text = 'completed'`;
    case "cancelled":
      return statusIn(CANCELLED);
    case "needs_action":
      return sql`(
        ${statusIn(NEEDS_ACTION_STATUSES)}
        OR (${statusNotIn(CLOSED)} AND ${NO_ASSIGNMENT})
        OR (${statusIn(SCHEDULABLE)} AND c.scheduled_at IS NULL)
        OR (${statusNotIn(CLOSED)} AND c.scheduled_at < ${now})
      )`;
    case "all":
    default:
      return sql`TRUE`;
  }
}

/** Escape LIKE wildcards so a search for "50%" matches literally. */
export function likePattern(term: string): string {
  return `%${term.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

/** Search across customer, case, service and assigned staff fields (ILIKE, trigram-indexed). */
export function searchCondition(term: string): Prisma.Sql | null {
  const q = term.trim().slice(0, 80);
  if (!q) return null;
  const like = likePattern(q);
  const parts: Prisma.Sql[] = [
    sql`c.case_number ILIKE ${like}`,
    sql`c.guest_name ILIKE ${like}`,
    sql`c.guest_email ILIKE ${like}`,
    sql`c.guest_phone ILIKE ${like}`,
    sql`c.other_service_name ILIKE ${like}`,
    sql`u.name ILIKE ${like}`,
    sql`u.email ILIKE ${like}`,
    sql`u.phone ILIKE ${like}`,
    sql`s.name ILIKE ${like}`,
    sql`EXISTS (
      SELECT 1 FROM staff_assignments sas JOIN "User" su ON su.id = sas.user_id
      WHERE sas.case_id = c.id AND (su.name ILIKE ${like} OR su.email ILIKE ${like})
    )`,
  ];
  const digits = q.replace(/\D/g, "");
  if (digits.length >= 3 && digits !== q) {
    const digitLike = likePattern(digits);
    parts.push(sql`c.guest_phone LIKE ${digitLike}`, sql`u.phone LIKE ${digitLike}`);
  }
  if (/^[a-z0-9]{20,}$/i.test(q)) parts.push(sql`c.id = ${q}`);
  return sql`(${join(parts, " OR ")})`;
}

/** Latest-invoice total and approved payments, matching the badge on each row. */
const PAYMENT_LATERAL = sql`
  LEFT JOIN LATERAL (
    SELECT i.id, i.amount, i.deposit_amount FROM invoices i
    WHERE i.case_id = c.id ORDER BY i.created_at DESC LIMIT 1
  ) inv ON TRUE
  LEFT JOIN LATERAL (
    SELECT
      COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'approved'), 0)::bigint AS paid,
      COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'submitted'), 0)::bigint AS pending
    FROM "Payment" p
    WHERE inv.id IS NOT NULL AND p.invoice_id = inv.id
  ) pay ON TRUE`;

const TOTAL_EXPR = sql`COALESCE(inv.amount, c.deal_value, 0)`;
const PAID_EXPR = sql`COALESCE(pay.paid, 0)`;

export function paymentCondition(filter: WorkCenterQuery["paymentStatus"]): Prisma.Sql | null {
  switch (filter) {
    case "unpaid":
      return sql`${PAID_EXPR} <= 0`;
    case "paid":
      return sql`(${PAID_EXPR} > 0 AND ${TOTAL_EXPR} > 0 AND ${PAID_EXPR} >= ${TOTAL_EXPR})`;
    case "partial":
      return sql`(${PAID_EXPR} > 0 AND NOT (${TOTAL_EXPR} > 0 AND ${PAID_EXPR} >= ${TOTAL_EXPR}))`;
    case "outstanding":
      // Money still due on a live job: priced, not fully paid, not cancelled/refunded.
      return sql`(${statusNotIn(CANCELLED)} AND ${TOTAL_EXPR} > 0 AND ${PAID_EXPR} < ${TOTAL_EXPR})`;
    default:
      return null;
  }
}

/** Dates are Bangkok calendar days (UTC+7, no DST). */
export function bangkokDayStart(day: string): Date {
  return new Date(`${day}T00:00:00.000+07:00`);
}

/** Every filter except the tab. Shared by the list and the tab counts. */
export function baseConditions(query: WorkCenterQuery): Prisma.Sql[] {
  const parts: Prisma.Sql[] = [];
  if (query.staffId !== "all") {
    parts.push(
      sql`EXISTS (SELECT 1 FROM staff_assignments saf WHERE saf.case_id = c.id AND saf.user_id = ${query.staffId})`
    );
  }
  if (query.serviceId === "other") parts.push(sql`c.service_id IS NULL`);
  else if (query.serviceId !== "all") parts.push(sql`c.service_id = ${query.serviceId}`);
  if (query.source !== "all") parts.push(sql`c.lead_source = ${query.source}`);
  if (query.dateFrom) parts.push(sql`c.created_at >= ${bangkokDayStart(query.dateFrom)}`);
  if (query.dateTo) {
    const end = new Date(bangkokDayStart(query.dateTo).getTime() + 24 * 60 * 60 * 1000);
    parts.push(sql`c.created_at < ${end}`);
  }
  if (query.assigned === "unassigned") {
    parts.push(sql`(${statusNotIn(CLOSED)} AND ${NO_ASSIGNMENT})`);
  }
  const search = searchCondition(query.search);
  if (search) parts.push(search);
  const payment = paymentCondition(query.paymentStatus);
  if (payment) parts.push(payment);
  return parts;
}

function whereClause(parts: Prisma.Sql[]): Prisma.Sql {
  return parts.length ? sql`WHERE ${join(parts, " AND ")}` : empty;
}

const SORT_EXPR: Record<WorkCenterSort, Prisma.Sql> = {
  updated: sql`c.updated_at`,
  created: sql`c.created_at`,
  scheduled: sql`c.scheduled_at`,
  caseNumber: sql`c.case_number`,
  customer: sql`LOWER(COALESCE(u.name, c.guest_name, ''))`,
  service: sql`LOWER(COALESCE(s.name, c.other_service_name, ''))`,
  due: sql`(CASE WHEN ${statusIn(CANCELLED)} THEN 0 ELSE GREATEST(${TOTAL_EXPR} - ${PAID_EXPR}, 0) END)`,
};

export function orderClause(sort: WorkCenterSort, dir: "asc" | "desc"): Prisma.Sql {
  const direction = dir === "asc" ? sql`ASC` : sql`DESC`;
  // Empty appointment dates always sort last; id breaks ties so paging is stable.
  return sql`ORDER BY ${SORT_EXPR[sort]} ${direction} NULLS LAST, c.updated_at DESC, c.id DESC`;
}

function needsPaymentJoin(query: WorkCenterQuery): boolean {
  return query.paymentStatus !== "all" || query.sort === "due";
}

/**
 * One statement: pick the page of case ids (with the filtered total via a window count),
 * then join customer, service, latest invoice, approved payments and the displayed staff
 * member for just those rows. Primary assignee wins; otherwise the earliest assignment.
 */
export function listSql(query: WorkCenterQuery, now: Date): Prisma.Sql {
  const parts = [tabCondition(query.tab, now), ...baseConditions(query)];
  const paymentJoin = needsPaymentJoin(query) ? PAYMENT_LATERAL : empty;
  const offset = (query.page - 1) * query.pageSize;
  return sql`
    WITH page AS (
      SELECT c.id, COUNT(*) OVER () AS total, ROW_NUMBER() OVER (${orderClause(query.sort, query.dir)}) AS rn
      FROM "Case" c
      LEFT JOIN "User" u ON u.id = c.user_id
      LEFT JOIN "Service" s ON s.id = c.service_id
      ${paymentJoin}
      ${whereClause(parts)}
      ${orderClause(query.sort, query.dir)}
      LIMIT ${query.pageSize} OFFSET ${offset}
    )
    SELECT
      c.id, c.case_number AS "caseNumber", c.status::text AS status,
      c.guest_name AS "guestName", c.guest_email AS "guestEmail", c.guest_phone AS "guestPhone",
      c.other_service_name AS "otherServiceName", c.documents_required AS "documentsRequired",
      c.deal_value AS "dealValue", c.updated_at AS "updatedAt", c.created_at AS "createdAt",
      c.scheduled_at AS "scheduledAt",
      u.name AS "userName", u.email AS "userEmail", u.phone AS "userPhone",
      s.name AS "serviceName",
      inv.amount AS "invoiceAmount", inv.deposit_amount AS "depositAmount",
      COALESCE(pay.paid, 0)::bigint AS "paidSatang",
      COALESCE(pay.pending, 0)::bigint AS "pendingSatang",
      st.id AS "staffId", st.name AS "staffName", st.email AS "staffEmail",
      page.total
    FROM page
    JOIN "Case" c ON c.id = page.id
    LEFT JOIN "User" u ON u.id = c.user_id
    LEFT JOIN "Service" s ON s.id = c.service_id
    ${PAYMENT_LATERAL}
    LEFT JOIN LATERAL (
      SELECT su.id, su.name, su.email FROM staff_assignments sa
      JOIN "User" su ON su.id = sa.user_id
      WHERE sa.case_id = c.id
      ORDER BY (sa.role = 'primary') DESC, sa.assigned_at ASC
      LIMIT 1
    ) st ON TRUE
    ORDER BY page.rn`;
}

/** Fallback total when the requested page is past the end (window count returns no row). */
export function countSql(query: WorkCenterQuery, now: Date): Prisma.Sql {
  const parts = [tabCondition(query.tab, now), ...baseConditions(query)];
  const paymentJoin = query.paymentStatus !== "all" ? PAYMENT_LATERAL : empty;
  return sql`
    SELECT COUNT(*)::bigint AS total
    FROM "Case" c
    LEFT JOIN "User" u ON u.id = c.user_id
    LEFT JOIN "Service" s ON s.id = c.service_id
    ${paymentJoin}
    ${whereClause(parts)}`;
}

/**
 * One pass for every tab badge (same non-tab filters as the list) plus money totals for
 * exactly what the list shows (current tab too). Cancelled / refunded work is left out
 * of the money totals so they match what staff can still collect.
 */
export function tabCountsSql(query: WorkCenterQuery, now: Date): Prisma.Sql {
  const columns = WORK_CENTER_TABS.map(
    (tab) => sql`COUNT(*) FILTER (WHERE ${tabCondition(tab.id, now)})::bigint AS ${Prisma.raw(`"${tab.id}"`)}`
  );
  const live = sql`${tabCondition(query.tab, now)} AND ${statusNotIn(CANCELLED)}`;
  const money = [
    sql`COALESCE(SUM(${TOTAL_EXPR}) FILTER (WHERE ${live}), 0)::bigint AS "bookedSatang"`,
    sql`COALESCE(SUM(${PAID_EXPR}) FILTER (WHERE ${live}), 0)::bigint AS "collectedSatang"`,
    sql`COALESCE(SUM(GREATEST(${TOTAL_EXPR} - ${PAID_EXPR}, 0)) FILTER (WHERE ${live}), 0)::bigint AS "outstandingSatang"`,
    sql`COALESCE(SUM(COALESCE(pay.pending, 0)) FILTER (WHERE ${live}), 0)::bigint AS "pendingSatang"`,
  ];
  return sql`
    SELECT ${join([...columns, ...money], ", ")}
    FROM "Case" c
    LEFT JOIN "User" u ON u.id = c.user_id
    LEFT JOIN "Service" s ON s.id = c.service_id
    ${PAYMENT_LATERAL}
    ${whereClause(baseConditions(query))}`;
}

export type WorkCenterSqlRow = {
  id: string;
  caseNumber: string;
  status: CaseStatus;
  guestName: string | null;
  guestEmail: string | null;
  guestPhone: string | null;
  otherServiceName: string | null;
  documentsRequired: unknown;
  dealValue: number | null;
  updatedAt: Date;
  createdAt: Date;
  scheduledAt: Date | null;
  userName: string | null;
  userEmail: string | null;
  userPhone: string | null;
  serviceName: string | null;
  invoiceAmount: number | null;
  depositAmount: number | null;
  paidSatang: bigint | number;
  pendingSatang: bigint | number;
  staffId: string | null;
  staffName: string | null;
  staffEmail: string | null;
  total: bigint | number;
};
