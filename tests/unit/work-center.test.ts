import { describe, expect, it } from "vitest";
import {
  deriveWorkActions,
  isDestructiveCaseStatus,
  isWorkCenterTab,
  normalizePageSize,
  parseWorkCenterQuery,
  serializeWorkCenterQuery,
  workCenterSearchOr,
  workCenterTabWhere,
  workStatusTone,
} from "@/lib/admin/work-center";

describe("work-center helpers", () => {
  it("recognizes known tabs", () => {
    expect(isWorkCenterTab("needs_action")).toBe(true);
    expect(isWorkCenterTab("bogus")).toBe(false);
  });

  it("maps awaiting payment tab to payment statuses", () => {
    const where = workCenterTabWhere("awaiting_payment");
    expect(where).toEqual({
      status: {
        in: ["awaiting_payment", "awaiting_initial_payment", "milestone_due"],
      },
    });
  });

  it("derives actionable hints for unassigned overdue payment work", () => {
    const actions = deriveWorkActions({
      status: "awaiting_payment",
      assignedStaffId: null,
      scheduledAt: null,
      outstandingSatang: 350000,
      paymentStatus: "unpaid",
      documentsRequired: [],
      now: new Date("2026-11-22T00:00:00.000Z"),
    });
    const labels = actions.map((a) => a.label);
    expect(labels).toContain("Assign staff");
    expect(labels.some((l) => l.includes("Payment outstanding"))).toBe(true);
  });

  it("flags overdue appointments", () => {
    const actions = deriveWorkActions({
      status: "in_progress",
      assignedStaffId: "staff-1",
      scheduledAt: "2026-01-01T00:00:00.000Z",
      outstandingSatang: 0,
      paymentStatus: "paid",
      documentsRequired: [],
      now: new Date("2026-11-22T00:00:00.000Z"),
    });
    expect(actions.some((a) => a.code === "overdue")).toBe(true);
  });

  it("uses accessible status tones", () => {
    expect(workStatusTone("completed")).toBe("green");
    expect(workStatusTone("awaiting_payment")).toBe("yellow");
    expect(workStatusTone("in_progress")).toBe("blue");
    expect(workStatusTone("cancelled")).toBe("grey");
    expect(workStatusTone("refund_pending")).toBe("red");
  });
});

describe("work center query helpers", () => {
  it("defaults page size to 25 and accepts 50 or 100", () => {
    expect(normalizePageSize(undefined)).toBe(25);
    expect(normalizePageSize("20")).toBe(25);
    expect(normalizePageSize(50)).toBe(50);
    expect(normalizePageSize("100")).toBe(100);
    expect(normalizePageSize(1000)).toBe(25);
  });

  it("round-trips filters and omits defaults", () => {
    const query = parseWorkCenterQuery({
      tab: "needs_action",
      search: "  sandy ",
      staffId: "staff-1",
      page: "2",
      pageSize: "50",
    });
    expect(query.search).toBe("sandy");
    expect(query.pageSize).toBe(50);
    const serialized = serializeWorkCenterQuery(query);
    expect(serialized).toContain("tab=needs_action");
    expect(serialized).not.toContain("paymentStatus");
    expect(parseWorkCenterQuery(Object.fromEntries(new URLSearchParams(serialized)))).toEqual(query);
  });

  it("searches service, staff, phone, and case fields", () => {
    const clause = JSON.stringify(workCenterSearchOr("Sandy"));
    expect(clause).toContain("staffAssignments");
    expect(clause).toContain("service");
    expect(clause).toContain("guestPhone");
    expect(clause).toContain("caseNumber");
    expect(workCenterSearchOr("  ")).toEqual([]);
  });

  it("flags destructive statuses that need confirmation", () => {
    expect(isDestructiveCaseStatus("cancelled")).toBe(true);
    expect(isDestructiveCaseStatus("refunded")).toBe(true);
    expect(isDestructiveCaseStatus("in_progress")).toBe(false);
  });
});
