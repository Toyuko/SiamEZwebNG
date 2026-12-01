import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { isAdminAuthBypassEnabled } from "@/lib/auth/admin-bypass";
import { CASE_STATUS_LABELS } from "@/lib/domain/case-status";
import { caseServiceName } from "@/lib/jobs/intake";
import { logAdminTiming } from "@/lib/admin/perf";
import {
  ADMIN_SEARCH_CACHE_MS,
  normalizeAdminSearchQuery,
  shouldRunAdminSearch,
} from "@/lib/admin/search-query";
import type { CaseStatus } from "@prisma/client";

export type AdminSearchGroup = {
  id: "customers" | "cases" | "invoices" | "staff" | "companies";
  label: string;
  items: AdminSearchItem[];
};

export type AdminSearchItem = {
  id: string;
  title: string;
  subtitle?: string;
  /** Status, assignee, or other secondary line. */
  detail?: string;
  href: string;
};

const CACHE_LIMIT = 40;
const searchCache = new Map<string, { at: number; groups: AdminSearchGroup[] }>();
const inflight = new Map<string, Promise<AdminSearchGroup[]>>();

async function ensureStaffSearchAccess() {
  if (isAdminAuthBypassEnabled()) return;
  const session = await getSession();
  if (!session || (session.user.role !== "admin" && session.user.role !== "staff")) {
    throw new Error("Unauthorized");
  }
}

function remember(key: string, groups: AdminSearchGroup[]) {
  if (searchCache.has(key)) searchCache.delete(key);
  searchCache.set(key, { at: Date.now(), groups });
  while (searchCache.size > CACHE_LIMIT) {
    const oldest = searchCache.keys().next().value;
    if (!oldest) break;
    searchCache.delete(oldest);
  }
}

function statusLabel(status: CaseStatus | string) {
  return CASE_STATUS_LABELS[status as CaseStatus]?.en ?? status;
}

async function runSearch(q: string): Promise<AdminSearchGroup[]> {
  const started = Date.now();
  const looksLikeEmail = q.includes("@");
  const digits = q.replace(/\D/g, "");
  const phoneClause = digits.length >= 3 ? [{ phone: { contains: digits } }] : [];

  const [cases, customers, invoices, staff, companies] = await Promise.all([
    prisma.case.findMany({
      where: {
        OR: [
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
          ...(digits.length >= 3 && digits !== q
            ? [
                { guestPhone: { contains: digits } },
                { user: { phone: { contains: digits } } },
              ]
            : []),
          ...(/^[a-z0-9]{20,}$/i.test(q) ? [{ id: q }] : []),
        ],
      },
      take: 6,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        caseNumber: true,
        status: true,
        guestName: true,
        guestEmail: true,
        otherServiceName: true,
        service: { select: { name: true } },
        user: { select: { name: true, email: true } },
        staffAssignments: {
          take: 1,
          orderBy: { assignedAt: "asc" },
          select: { user: { select: { name: true, email: true } } },
        },
      },
    }),
    prisma.user.findMany({
      where: {
        role: "customer",
        OR: looksLikeEmail
          ? [
              { email: { equals: q, mode: "insensitive" } },
              { email: { startsWith: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ]
          : [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
              ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
            ],
      },
      take: 5,
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, email: true, phone: true },
    }),
    prisma.invoice.findMany({
      where: {
        OR: [
          { invoiceNumber: { contains: q, mode: "insensitive" } },
          { case: { caseNumber: { contains: q, mode: "insensitive" } } },
          { user: { name: { contains: q, mode: "insensitive" } } },
          { user: { email: { contains: q, mode: "insensitive" } } },
          { case: { guestName: { contains: q, mode: "insensitive" } } },
          { case: { guestEmail: { contains: q, mode: "insensitive" } } },
          ...(/^[a-z0-9]{20,}$/i.test(q) ? [{ id: q }] : []),
        ],
      },
      take: 5,
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        case: { select: { caseNumber: true, guestName: true } },
        user: { select: { name: true, email: true } },
      },
    }),
    prisma.user.findMany({
      where: {
        role: { in: ["admin", "staff", "freelancer"] },
        active: true,
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { phone: { contains: q, mode: "insensitive" } },
          ...phoneClause,
        ],
      },
      take: 4,
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, role: true },
    }),
    prisma.company.findMany({
      where: {
        OR: [
          { companyName: { contains: q, mode: "insensitive" } },
          { user: { email: { contains: q, mode: "insensitive" } } },
        ],
      },
      take: 3,
      orderBy: { createdAt: "desc" },
      select: { id: true, companyName: true, isVerified: true },
    }),
  ]);

  const groups: AdminSearchGroup[] = [];

  if (customers.length) {
    groups.push({
      id: "customers",
      label: "Customers",
      items: customers.map((customer) => ({
        id: customer.id,
        title: customer.name?.trim() || customer.email,
        subtitle: [customer.email, customer.phone].filter(Boolean).join(" · "),
        href: `/admin/clients/${customer.id}`,
      })),
    });
  }

  if (cases.length) {
    groups.push({
      id: "cases",
      label: "Cases",
      items: cases.map((row) => {
        const assignee = row.staffAssignments[0]?.user;
        const customer =
          row.user?.name?.trim() || row.guestName?.trim() || row.user?.email || row.guestEmail || "Customer";
        return {
          id: row.id,
          title: customer,
          subtitle: `${row.caseNumber} · ${caseServiceName(row)}`,
          detail: `${statusLabel(row.status)} · ${assignee?.name || assignee?.email || "Unassigned"}`,
          href: `/admin/work-center/${row.id}`,
        };
      }),
    });
  }

  if (invoices.length) {
    groups.push({
      id: "invoices",
      label: "Invoices",
      items: invoices.map((invoice) => ({
        id: invoice.id,
        title: invoice.invoiceNumber ?? `Invoice ${invoice.id.slice(0, 8)}`,
        subtitle: [
          invoice.case.caseNumber,
          invoice.user?.name || invoice.case.guestName || invoice.user?.email,
        ]
          .filter(Boolean)
          .join(" · "),
        detail: statusLabel(invoice.status),
        href: `/admin/invoices/${invoice.id}`,
      })),
    });
  }

  if (staff.length) {
    groups.push({
      id: "staff",
      label: "Staff",
      items: staff.map((person) => ({
        id: person.id,
        title: person.name?.trim() || person.email,
        subtitle: person.email,
        detail: person.role,
        href: `/admin/staff/${person.id}/edit`,
      })),
    });
  }

  if (companies.length) {
    groups.push({
      id: "companies",
      label: "Companies",
      items: companies.map((company) => ({
        id: company.id,
        title: company.companyName,
        detail: company.isVerified ? "Verified" : "Pending verification",
        href: `/admin/companies/${company.id}`,
      })),
    });
  }

  logAdminTiming("admin.search", started, {
    groups: groups.length,
    rows: groups.reduce((sum, group) => sum + group.items.length, 0),
  });

  return groups;
}

export async function searchAdmin(query: string): Promise<AdminSearchGroup[]> {
  await ensureStaffSearchAccess();
  const q = normalizeAdminSearchQuery(query);
  if (!shouldRunAdminSearch(q)) return [];

  const key = q.toLowerCase();
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < ADMIN_SEARCH_CACHE_MS) {
    remember(key, hit.groups);
    return hit.groups;
  }

  const pending = inflight.get(key);
  if (pending) return pending;

  const promise = runSearch(q)
    .then((groups) => {
      remember(key, groups);
      return groups;
    })
    .finally(() => {
      inflight.delete(key);
    });
  inflight.set(key, promise);
  return promise;
}

/** Test helper. */
export function clearAdminSearchCache() {
  searchCache.clear();
  inflight.clear();
}
