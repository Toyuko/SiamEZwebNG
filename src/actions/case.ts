"use server";

import { prisma } from "@/lib/db";
import type { CaseStatus } from "@prisma/client";
import { requireStaff } from "@/lib/auth";
import { updateCaseStatus as updateCaseStatusDomain } from "@/lib/domain/cases";
import { invalidateWorkCenter } from "@/lib/admin/invalidate-work-center";

export async function updateCaseStatus(caseId: string, status: CaseStatus) {
  await requireStaff();
  const updated = await updateCaseStatusDomain(caseId, status);
  invalidateWorkCenter(caseId);
  return updated;
}

export async function assignStaff(caseId: string, userId: string, role: string = "support") {
  await requireStaff();
  const assignment = await prisma.staffAssignment.upsert({
    where: {
      caseId_userId: { caseId, userId },
    },
    create: { caseId, userId, role },
    update: { role },
  });
  invalidateWorkCenter(caseId);
  return assignment;
}

export async function addCaseNote(
  caseId: string,
  userId: string,
  content: string,
  isInternal: boolean = true
) {
  await requireStaff();
  const note = await prisma.caseNote.create({
    data: { caseId, userId, content, isInternal },
  });
  invalidateWorkCenter(caseId);
  return note;
}
