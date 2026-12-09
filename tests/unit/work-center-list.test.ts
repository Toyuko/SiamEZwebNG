import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import {
  defaultSortDir,
  deriveDepositState,
  derivePaymentDisplay,
  deriveWorkStage,
  formatWorkDateTime,
  parseWorkCenterQuery,
  serializeWorkCenterQuery,
} from "@/lib/admin/work-center";
import {
  baseConditions,
  countSql,
  likePattern,
  listSql,
  orderClause,
  paymentCondition,
  searchCondition,
  tabCondition,
  tabCountsSql,
} from "@/data-access/work-center-sql";
import { toWorkItem } from "@/data-access/work-center";

const NOW = new Date("2026-12-09T10:00:00.000Z");

/** Render a Prisma.Sql with numbered placeholders, collapsed whitespace. */
function text(sql: Prisma.Sql) {
  return sql.text.replace(/\s+/g, " ").trim();
}

describe("work stage is separate from payment", () => {
  it("never shows a payment state as the work status", () => {
    const stages = (["paid", "initial_payment_paid", "confirmed"] as const).map((status) =>
      deriveWorkStage(status, null)
    );
    expect(stages).toEqual(["to_schedule", "to_schedule", "to_schedule"]);
    expect(deriveWorkStage("paid", "2026-12-20T03:00:00.000Z")).toBe("scheduled");
    expect(deriveWorkStage("in_progress", "2026-12-20T03:00:00.000Z")).toBe("in_progress");
    expect(deriveWorkStage("in_progress", null)).toBe("to_schedule");
  });

  it("maps every other status to a workflow stage", () => {
    expect(deriveWorkStage("new", null)).toBe("review");
    expect(deriveWorkStage("under_review", null)).toBe("review");
    expect(deriveWorkStage("pending_docs", null)).toBe("awaiting_customer");
    expect(deriveWorkStage("quoted", null)).toBe("awaiting_customer");
    expect(deriveWorkStage("awaiting_payment", null)).toBe("awaiting_payment");
    expect(deriveWorkStage("milestone_due", null)).toBe("awaiting_payment");
    expect(deriveWorkStage("refund_pending", null)).toBe("refund_pending");
    expect(deriveWorkStage("completed", null)).toBe("completed");
    expect(deriveWorkStage("cancelled", null)).toBe("cancelled");
    expect(deriveWorkStage("refunded", null)).toBe("cancelled");
  });

  it("shows amount due only on live, priced, unpaid work", () => {
    expect(derivePaymentDisplay({ status: "paid", totalSatang: 700000, paidSatang: 0 })).toEqual({
      state: "unpaid",
      dueSatang: 700000,
    });
    expect(
      derivePaymentDisplay({ status: "in_progress", totalSatang: 700000, paidSatang: 300000 })
    ).toEqual({ state: "partial", dueSatang: 400000 });
    expect(
      derivePaymentDisplay({ status: "completed", totalSatang: 700000, paidSatang: 700000 })
    ).toEqual({ state: "paid", dueSatang: 0 });
    expect(derivePaymentDisplay({ status: "new", totalSatang: 0, paidSatang: 0 })).toEqual({
      state: "not_billed",
      dueSatang: 0,
    });
  });

  it("never chases money on cancelled or refunded work", () => {
    expect(
      derivePaymentDisplay({ status: "cancelled", totalSatang: 700000, paidSatang: 0 })
    ).toEqual({ state: "void", dueSatang: 0 });
    expect(
      derivePaymentDisplay({ status: "refunded", totalSatang: 700000, paidSatang: 700000 })
    ).toEqual({ state: "paid", dueSatang: 0 });
  });

  it("builds list items with stage, payment display and the old payment status", () => {
    const item = toWorkItem(
      {
        id: "c1",
        caseNumber: "SE-2026-AAA",
        status: "paid",
        guestName: "Dean",
        guestEmail: "dean@example.test",
        guestPhone: null,
        otherServiceName: null,
        documentsRequired: null,
        dealValue: 700000,
        updatedAt: NOW,
        createdAt: NOW,
        scheduledAt: null,
        userName: null,
        userEmail: null,
        userPhone: null,
        serviceName: "Driver's License",
        invoiceAmount: 700000,
        depositAmount: null,
        paidSatang: BigInt(0),
        pendingSatang: BigInt(0),
        staffId: null,
        staffName: null,
        staffEmail: null,
        total: BigInt(1),
      },
      NOW
    );
    expect(item.stage).toBe("to_schedule");
    expect(item.paymentStatus).toBe("unpaid");
    expect(item.paymentDisplay).toBe("unpaid");
    expect(item.dueSatang).toBe(700000);
    expect(item.serviceName).toBe("Driver's License");
    expect(item.actions.map((a) => a.code)).toContain("unassigned");
  });
});

describe("query parsing (URL is untrusted input)", () => {
  it("defaults to Updated, newest first", () => {
    const query = parseWorkCenterQuery({});
    expect(query.sort).toBe("updated");
    expect(query.dir).toBe("desc");
    expect(serializeWorkCenterQuery(query)).toBe("");
  });

  it("round-trips sort, quick filters and paging", () => {
    const query = parseWorkCenterQuery({
      sort: "customer",
      assigned: "unassigned",
      paymentStatus: "outstanding",
      page: "3",
    });
    expect(query.dir).toBe(defaultSortDir("customer"));
    const serialized = serializeWorkCenterQuery(query);
    expect(serialized).toBe("paymentStatus=outstanding&assigned=unassigned&sort=customer&page=3");
    expect(parseWorkCenterQuery(Object.fromEntries(new URLSearchParams(serialized)))).toEqual(query);
  });

  it("rejects junk values", () => {
    const query = parseWorkCenterQuery({
      sort: "drop table",
      dir: "sideways",
      page: "-4",
      staffId: "x'; --",
      dateFrom: "yesterday",
      paymentStatus: "free",
      assigned: "maybe",
    });
    expect(query).toMatchObject({
      sort: "updated",
      dir: "desc",
      page: 1,
      staffId: "all",
      dateFrom: "",
      paymentStatus: "all",
      assigned: "all",
    });
    expect(parseWorkCenterQuery({ page: "99999999" }).page).toBe(10_000);
  });
});

describe("server-side SQL (filters, search, sort, paging)", () => {
  const base = parseWorkCenterQuery({});

  it("binds every user value as a parameter", () => {
    const query = parseWorkCenterQuery({
      search: "o'brien%",
      staffId: "staff_1",
      serviceId: "svc_1",
      source: "facebook",
      dateFrom: "2026-12-01",
      dateTo: "2026-12-09",
    });
    const sql = listSql(query, NOW);
    expect(sql.sql).not.toContain("o'brien");
    expect(sql.sql).not.toContain("staff_1");
    expect(sql.values).toContain("%o'brien\\%%");
    expect(sql.values).toContain("staff_1");
    expect(sql.values).toContain("svc_1");
    expect(sql.values).toContain("facebook");
  });

  it("escapes LIKE wildcards", () => {
    expect(likePattern("50%_off\\")).toBe("%50\\%\\_off\\\\%");
  });

  it("searches customer, case, service and staff fields, plus phone digits", () => {
    const sql = text(searchCondition("081-234 5678")!);
    for (const column of [
      "c.case_number",
      "c.guest_name",
      "c.guest_email",
      "c.guest_phone",
      "u.name",
      "u.phone",
      "s.name",
      "su.name",
    ]) {
      expect(sql).toContain(column);
    }
    expect(searchCondition("081-234 5678")!.values).toContain("%0812345678%");
    expect(searchCondition("   ")).toBeNull();
  });

  it("uses Bangkok calendar days for date filters", () => {
    const parts = baseConditions(parseWorkCenterQuery({ dateFrom: "2026-12-01", dateTo: "2026-12-01" }));
    const values = parts.flatMap((part) => part.values) as Date[];
    expect(values[0]!.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(values[1]!.toISOString()).toBe("2026-12-01T17:00:00.000Z");
  });

  it("pages with LIMIT/OFFSET and returns the total in the same statement", () => {
    const sql = listSql(parseWorkCenterQuery({ page: "3", pageSize: "50" }), NOW);
    expect(text(sql)).toContain("COUNT(*) OVER ()");
    expect(text(sql)).toMatch(/LIMIT \$\d+ OFFSET \$\d+/);
    expect(sql.values).toEqual(expect.arrayContaining([50, 100]));
  });

  it("only joins payments for the page unless payment is filtered or sorted", () => {
    const plain = text(listSql(base, NOW));
    const pageCte = plain.slice(0, plain.indexOf(") SELECT"));
    expect(pageCte).not.toContain("invoices");
    const filtered = text(listSql({ ...base, paymentStatus: "outstanding" }, NOW));
    expect(filtered.slice(0, filtered.indexOf(") SELECT"))).toContain("invoices");
    const sorted = text(listSql({ ...base, sort: "due", dir: "desc" }, NOW));
    expect(sorted.slice(0, sorted.indexOf(") SELECT"))).toContain("invoices");
  });

  it("outstanding excludes cancelled work and unpriced jobs", () => {
    const sql = text(paymentCondition("outstanding")!);
    expect(sql).toContain("NOT IN");
    expect(paymentCondition("outstanding")!.values).toEqual(
      expect.arrayContaining(["cancelled", "refunded"])
    );
    expect(sql).toContain("> 0");
    expect(paymentCondition("all")).toBeNull();
  });

  it("unassigned quick filter ignores closed work", () => {
    const parts = baseConditions({ ...base, assigned: "unassigned" });
    const sql = text(parts[0]!);
    expect(sql).toContain("NOT EXISTS (SELECT 1 FROM staff_assignments");
    expect(parts[0]!.values).toEqual(expect.arrayContaining(["completed", "cancelled", "refunded"]));
  });

  it("sorts by a whitelisted expression with a stable tiebreak", () => {
    expect(text(orderClause("updated", "desc"))).toBe(
      "ORDER BY c.updated_at DESC NULLS LAST, c.updated_at DESC, c.id DESC"
    );
    expect(text(orderClause("customer", "asc"))).toContain("LOWER(COALESCE(u.name, c.guest_name, '')) ASC");
  });

  it("needs-action tab covers review, unassigned, unscheduled and overdue work", () => {
    const sql = tabCondition("needs_action", NOW);
    expect(text(sql)).toContain("NOT EXISTS");
    expect(text(sql)).toContain("c.scheduled_at IS NULL");
    expect(text(sql)).toContain("c.scheduled_at <");
    expect(sql.values).toContain(NOW);
    expect(text(tabCondition("all", NOW))).toBe("TRUE");
  });

  it("counts every tab in one statement with the non-tab filters", () => {
    const sql = text(tabCountsSql({ ...base, tab: "completed", serviceId: "svc_1" }, NOW));
    for (const tab of ["all", "needs_action", "in_progress", "awaiting_customer", "awaiting_payment", "completed", "cancelled"]) {
      expect(sql).toContain(`AS "${tab}"`);
    }
    expect(sql.match(/c\.service_id = \$/g)?.length).toBe(1);
    expect(text(countSql(base, NOW))).toContain("COUNT(*)");
  });
});

describe("dates are shown in Asia/Bangkok", () => {
  it("converts UTC to Bangkok time and hides the current year", () => {
    expect(formatWorkDateTime("2026-12-09T10:20:00.000Z", { now: NOW })).toBe("09 Dec, 17:20");
  });

  it("rolls over to the next Bangkok day", () => {
    expect(formatWorkDateTime("2026-12-08T18:30:00.000Z", { now: NOW })).toBe("09 Dec, 01:30");
  });

  it("shows the year for other years", () => {
    expect(formatWorkDateTime("2025-11-30T03:00:00.000Z", { now: NOW })).toBe("30 Nov 2025, 10:00");
  });

  it("uses Gregorian years in Thai", () => {
    expect(formatWorkDateTime("2025-11-30T03:00:00.000Z", { now: NOW, locale: "th" })).toContain("2025");
  });
});

describe("booking amounts: deposit, paid, remaining", () => {
  it("shows a deposit as due until payments cover it, then as paid", () => {
    const base = { status: "awaiting_payment" as const, depositSatang: 300000 };
    expect(deriveDepositState({ ...base, paidSatang: 0, dueSatang: 1000000 })).toBe("due");
    expect(deriveDepositState({ ...base, paidSatang: 300000, dueSatang: 700000 })).toBe("paid");
  });

  it("hides the deposit when none is set, the job is cancelled, or it is fully paid", () => {
    expect(
      deriveDepositState({ status: "awaiting_payment", depositSatang: null, paidSatang: 0, dueSatang: 5 })
    ).toBe("none");
    expect(
      deriveDepositState({ status: "cancelled", depositSatang: 300000, paidSatang: 0, dueSatang: 0 })
    ).toBe("none");
    expect(
      deriveDepositState({ status: "completed", depositSatang: 300000, paidSatang: 1000000, dueSatang: 0 })
    ).toBe("none");
  });

  it("list query reads the deposit and customer-submitted payments", () => {
    const q = text(listSql(parseWorkCenterQuery({}), NOW));
    expect(q).toContain('inv.deposit_amount AS "depositAmount"');
    expect(q).toContain("p.status = 'submitted'");
    expect(q).toContain('"pendingSatang"');
  });

  it("totals leave cancelled work out and follow the current tab", () => {
    const q = text(tabCountsSql(parseWorkCenterQuery({ tab: "in_progress" }), NOW));
    for (const col of ["bookedSatang", "collectedSatang", "outstandingSatang", "pendingSatang"]) {
      expect(q).toContain(`"${col}"`);
    }
    expect(q).toMatch(/NOT IN/);
  });
});
