import { beforeEach, describe, expect, it, vi } from "vitest";

const tx = {
  staffAssignment: { deleteMany: vi.fn(), create: vi.fn() },
  case: { update: vi.fn() },
};

vi.mock("@/lib/db", () => ({
  prisma: {
    case: { findUnique: vi.fn() },
    user: { findUnique: vi.fn() },
    $transaction: vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
  },
}));
vi.mock("@/lib/auth", () => ({ getSession: vi.fn() }));
vi.mock("@/lib/auth/admin-bypass", () => ({ isAdminAuthBypassEnabled: vi.fn(() => false) }));
vi.mock("@/lib/admin/invalidate-work-center", () => ({ invalidateWorkCenter: vi.fn() }));
vi.mock("@/data-access/work-center", () => ({
  listWorkCenter: vi.fn(),
  getWorkCenterSnapshot: vi.fn(),
}));
vi.mock("@/data-access/case-workspace", () => ({
  getCachedCaseShell: vi.fn(),
  getCachedCaseWorkspace: vi.fn(),
}));

import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { invalidateWorkCenter } from "@/lib/admin/invalidate-work-center";
import { reassignWorkItemAction } from "@/actions/work-center";

const mocked = prisma as unknown as {
  case: { findUnique: ReturnType<typeof vi.fn> };
  user: { findUnique: ReturnType<typeof vi.fn> };
};

describe("reassignWorkItemAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSession).mockResolvedValue({ user: { role: "staff" } } as never);
    mocked.case.findUnique.mockResolvedValue({ id: "case_1" });
  });

  it("rejects callers who are not staff", async () => {
    vi.mocked(getSession).mockResolvedValue({ user: { role: "client" } } as never);
    await expect(reassignWorkItemAction({ caseId: "case_1", userId: "u1" })).rejects.toThrow(
      "Unauthorized"
    );
  });

  it("replaces earlier assignments with one primary assignee", async () => {
    mocked.user.findUnique.mockResolvedValue({
      id: "staff_2",
      name: "Sandy",
      email: "sandy@siamez.test",
      role: "staff",
      active: true,
    });
    const result = await reassignWorkItemAction({ caseId: "case_1", userId: "staff_2" });
    expect(result).toEqual({
      ok: true,
      assignedStaff: { id: "staff_2", name: "Sandy", email: "sandy@siamez.test" },
    });
    expect(tx.staffAssignment.deleteMany).toHaveBeenCalledWith({ where: { caseId: "case_1" } });
    expect(tx.staffAssignment.create).toHaveBeenCalledWith({
      data: { caseId: "case_1", userId: "staff_2", role: "primary" },
    });
    expect(invalidateWorkCenter).toHaveBeenCalledWith("case_1");
  });

  it("unassigns when no user is given", async () => {
    const result = await reassignWorkItemAction({ caseId: "case_1", userId: null });
    expect(result).toEqual({ ok: true, assignedStaff: null });
    expect(tx.staffAssignment.deleteMany).toHaveBeenCalled();
    expect(tx.staffAssignment.create).not.toHaveBeenCalled();
  });

  it("refuses ids that are not active assignable workers", async () => {
    mocked.user.findUnique.mockResolvedValue({
      id: "client_1",
      name: "Client",
      email: "client@example.test",
      role: "client",
      active: true,
    });
    const result = await reassignWorkItemAction({ caseId: "case_1", userId: "client_1" });
    expect(result).toEqual({ ok: false, error: "not_assignable" });
    expect(tx.staffAssignment.deleteMany).not.toHaveBeenCalled();
  });

  it("reports a missing case", async () => {
    mocked.case.findUnique.mockResolvedValue(null);
    expect(await reassignWorkItemAction({ caseId: "nope", userId: null })).toEqual({
      ok: false,
      error: "not_found",
    });
  });
});
