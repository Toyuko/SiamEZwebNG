import { unstable_cache } from "next/cache";
import type { CaseStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cache } from "react";

const shellSelect = {
  id: true,
  caseNumber: true,
  status: true,
  isGuest: true,
  guestName: true,
  guestEmail: true,
  guestPhone: true,
  otherServiceName: true,
  legacyJobId: true,
  legacyOrderNumber: true,
  userId: true,
  service: { select: { id: true, name: true, slug: true } },
  user: { select: { id: true, name: true, email: true, phone: true } },
  staffAssignments: {
    take: 1,
    orderBy: { assignedAt: "asc" as const },
    select: { user: { select: { id: true, name: true, email: true } } },
  },
} satisfies Prisma.CaseSelect;

const workspaceSelect = {
  id: true,
  caseNumber: true,
  status: true,
  isGuest: true,
  guestName: true,
  guestEmail: true,
  guestPhone: true,
  otherServiceName: true,
  legacyJobId: true,
  legacyOrderNumber: true,
  userId: true,
  serviceId: true,
  formData: true,
  createdAt: true,
  user: { select: { id: true, name: true, email: true, phone: true, role: true } },
  service: { select: { id: true, name: true, slug: true, priceAmount: true } },
  staffAssignments: {
    orderBy: { assignedAt: "asc" as const },
    select: {
      id: true,
      caseId: true,
      userId: true,
      role: true,
      assignedAt: true,
      user: { select: { id: true, name: true, email: true, phone: true, role: true } },
    },
  },
  caseNotes: {
    orderBy: { createdAt: "desc" as const },
    take: 100,
    select: {
      id: true,
      caseId: true,
      userId: true,
      content: true,
      isInternal: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true } },
    },
  },
  documents: {
    orderBy: { createdAt: "desc" as const },
    take: 100,
    select: {
      id: true,
      name: true,
      documentType: true,
      mimeType: true,
      size: true,
      storageKey: true,
      createdAt: true,
    },
  },
  payments: {
    orderBy: { createdAt: "desc" as const },
    take: 50,
    select: {
      id: true,
      amount: true,
      currency: true,
      status: true,
      method: true,
      submittedAt: true,
      createdAt: true,
    },
  },
  invoices: {
    orderBy: { createdAt: "desc" as const },
    take: 50,
    select: {
      id: true,
      amount: true,
      currency: true,
      status: true,
      createdAt: true,
    },
  },
  quotes: {
    orderBy: { createdAt: "desc" as const },
    take: 20,
    select: {
      id: true,
      amount: true,
      currency: true,
      status: true,
      notes: true,
      createdAt: true,
    },
  },
  events: {
    orderBy: { start: "asc" as const },
    take: 50,
    select: {
      id: true,
      title: true,
      start: true,
      end: true,
      type: true,
      staff: { select: { name: true } },
    },
  },
} satisfies Prisma.CaseSelect;

export type CaseShell = Prisma.CaseGetPayload<{ select: typeof shellSelect }>;
export type CaseWorkspace = Prisma.CaseGetPayload<{ select: typeof workspaceSelect }>;

async function loadCaseShell(id: string): Promise<CaseShell | null> {
  return prisma.case.findUnique({ where: { id }, select: shellSelect });
}

async function loadCaseWorkspace(id: string): Promise<CaseWorkspace | null> {
  return prisma.case.findUnique({ where: { id }, select: workspaceSelect });
}

const cachedShell = unstable_cache(loadCaseShell, ["case-shell-v1"], {
  revalidate: 20,
  tags: ["admin-work-center"],
});

const cachedWorkspace = unstable_cache(loadCaseWorkspace, ["case-workspace-v1"], {
  revalidate: 10,
  tags: ["admin-work-center"],
});

export function getCachedCaseShell(id: string) {
  return cachedShell(id);
}

/** Request-deduped. Safe to call from several Suspense sections on one page. */
export const getCachedCaseWorkspace = cache(async (id: string) => cachedWorkspace(id));

export type { CaseStatus };
