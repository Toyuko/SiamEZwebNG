"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { isAdminAuthBypassEnabled } from "@/lib/auth/admin-bypass";
import { getWorkCenterSnapshot, listWorkCenter } from "@/data-access/work-center";
import { getCachedCaseShell, getCachedCaseWorkspace } from "@/data-access/case-workspace";
import { invalidateWorkCenter } from "@/lib/admin/invalidate-work-center";
import { isAssignableWorker } from "@/lib/jobs/intake";
import type { WorkCenterQuery } from "@/lib/admin/work-center";

async function ensureStaffAccess() {
  if (isAdminAuthBypassEnabled()) return;
  const session = await getSession();
  if (!session || (session.user.role !== "admin" && session.user.role !== "staff")) {
    throw new Error("Unauthorized");
  }
}

export async function listWorkCenterAction(filters: Partial<WorkCenterQuery>) {
  await ensureStaffAccess();
  return listWorkCenter(filters);
}

export async function getCaseShellAction(id: string) {
  await ensureStaffAccess();
  return getCachedCaseShell(id);
}

export async function getCaseWorkspaceAction(id: string) {
  await ensureStaffAccess();
  return getCachedCaseWorkspace(id);
}

export async function getWorkCenterSnapshotAction() {
  await ensureStaffAccess();
  return getWorkCenterSnapshot();
}

const reassignSchema = z.object({
  caseId: z.string().min(1).max(64),
  /** Empty string or null = unassign. */
  userId: z.string().max(64).nullable(),
});

export type ReassignResult =
  | { ok: true; assignedStaff: { id: string; name: string | null; email: string } | null }
  | { ok: false; error: "invalid" | "not_found" | "not_assignable" | "failed" };

/**
 * Set the one person responsible for a work item, from the Work Center row.
 * Same rule as "Edit job details": the case keeps a single primary assignee, so earlier
 * assignments are replaced (the old `assignStaff` appended, which made reassigning look
 * like it did nothing because the list shows the first assignee).
 */
export async function reassignWorkItemAction(input: {
  caseId: string;
  userId: string | null;
}): Promise<ReassignResult> {
  await ensureStaffAccess();
  const parsed = reassignSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const caseId = parsed.data.caseId;
  const userId = parsed.data.userId || null;

  try {
    const exists = await prisma.case.findUnique({ where: { id: caseId }, select: { id: true } });
    if (!exists) return { ok: false, error: "not_found" };

    let assignee: { id: string; name: string | null; email: string } | null = null;
    if (userId) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true, role: true, active: true },
      });
      // Never trust the client-sent id: it must be an active, assignable worker.
      if (!user || !isAssignableWorker(user)) return { ok: false, error: "not_assignable" };
      assignee = { id: user.id, name: user.name, email: user.email };
    }

    await prisma.$transaction(async (tx) => {
      await tx.staffAssignment.deleteMany({ where: { caseId } });
      if (assignee) {
        await tx.staffAssignment.create({
          data: { caseId, userId: assignee.id, role: "primary" },
        });
      }
      // Bump updatedAt so the change shows at the top of "Updated" sorting.
      await tx.case.update({ where: { id: caseId }, data: { updatedAt: new Date() } });
    });
    invalidateWorkCenter(caseId);
    return { ok: true, assignedStaff: assignee };
  } catch (error) {
    console.error("[work-center] reassign failed", error instanceof Error ? error.message : error);
    return { ok: false, error: "failed" };
  }
}
