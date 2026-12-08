"use client";

import { memo, useEffect, useRef, useState, type CSSProperties } from "react";
import { CalendarDays, ChevronDown, MoreHorizontal, Search, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { AdminPageShell } from "@/components/admin/AdminPageShell";
import { CaseOpenLink } from "@/components/admin/work-center/CaseOpenLink";
import { WorkRowMenu } from "@/components/admin/work-center/WorkRowMenu";
import { WorkStatusBadge } from "@/components/admin/work-center/WorkStatusBadge";
import {
  invalidateWorkListCache,
  readWorkListCache,
  writeWorkListCache,
  type WorkCenterListResponse,
} from "@/components/admin/work-center/list-cache";
import { rememberWorkCenterQuery } from "@/components/admin/work-center/query-memory";
import {
  PAYMENT_TONE_CLASS,
  WORK_CENTER_PAGE_SIZES,
  WORK_CENTER_SEARCH_DEBOUNCE_MS,
  WORK_CENTER_TABS,
  normalizePageSize,
  parseWorkCenterQuery,
  serializeWorkCenterQuery,
  type WorkCenterQuery,
} from "@/lib/admin/work-center";
import { LEAD_SOURCES, LEAD_SOURCE_LABELS, formatThb } from "@/lib/jobs/intake";
import type { WorkCenterItem } from "@/data-access/work-center";
import { cn } from "@/lib/utils";

const updatedFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function formatUpdated(iso: string) {
  return updatedFormatter.format(new Date(iso));
}

function paymentLabel(status: string) {
  if (status === "paid") return "Paid";
  if (status === "partial") return "Partial";
  return "Pending";
}

const WorkRow = memo(function WorkRow({
  item,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onChanged,
  staff,
}: {
  item: WorkCenterItem;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onChanged: () => void;
  staff: { id: string; name: string | null; email: string; role?: string | null }[];
}) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>();

  function toggleMenu() {
    const rect = anchorRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 256;
      const estimatedHeight = 280;
      const openUp = rect.bottom + estimatedHeight > window.innerHeight;
      const left = Math.min(
        Math.max(8, rect.right - menuWidth),
        Math.max(8, window.innerWidth - menuWidth - 8)
      );
      setMenuStyle({
        position: "fixed",
        top: openUp ? Math.max(8, rect.top - estimatedHeight) : rect.bottom + 4,
        left,
        marginTop: 0,
      });
    }
    onToggleMenu();
  }

  return (
    <tr className="transition-colors hover:bg-siam-surface/50">
      <td className="px-4 py-3">
        <CaseOpenLink id={item.id} className="font-semibold text-siam-ink hover:text-siam-blue">
          {item.customerName}
        </CaseOpenLink>
        <p className="mt-0.5 text-xs text-siam-ink-muted">
          {[item.customerEmail, item.customerPhone].filter(Boolean).join(" · ") || "—"}
        </p>
        {item.primaryAction ? (
          <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300">
            {item.primaryAction}
          </p>
        ) : null}
      </td>
      <td className="px-3 py-3 font-mono text-xs text-siam-ink">{item.caseNumber}</td>
      <td className="px-3 py-3 text-siam-ink">{item.serviceName}</td>
      <td className="px-3 py-3">
        <WorkStatusBadge status={item.status} />
      </td>
      <td className="px-3 py-3">
        <span
          className={cn(
            "inline-flex rounded-lg px-2 py-0.5 text-xs font-semibold",
            PAYMENT_TONE_CLASS[item.paymentStatus] ?? PAYMENT_TONE_CLASS.unpaid
          )}
        >
          {paymentLabel(item.paymentStatus)}
        </span>
        {item.outstandingSatang > 0 ? (
          <p className="mt-0.5 text-xs text-siam-ink-muted">{formatThb(item.outstandingSatang)} due</p>
        ) : null}
      </td>
      <td className="px-3 py-3 text-siam-ink-muted">
        {item.assignedStaff?.name || item.assignedStaff?.email || "Unassigned"}
      </td>
      <td className="px-3 py-3 text-siam-ink-muted">{formatUpdated(item.updatedAt)}</td>
      <td className="relative px-4 py-3 text-right">
        <div className="inline-flex items-center gap-1">
          <CaseOpenLink
            id={item.id}
            className="inline-flex h-9 items-center rounded-lg bg-siam-blue px-3 text-xs font-semibold text-white"
          >
            Open
          </CaseOpenLink>
          <button
            ref={anchorRef}
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE6F5] text-siam-ink-muted hover:bg-siam-surface"
            aria-label="More actions"
            aria-expanded={menuOpen}
            onClick={toggleMenu}
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>
        {menuOpen ? (
          <WorkRowMenu
            item={item}
            staff={staff}
            onChanged={onChanged}
            onClose={onCloseMenu}
            style={menuStyle}
          />
        ) : null}
      </td>
    </tr>
  );
});

export function WorkCenterClient({
  initial,
  services,
  staff,
  query: initialQuery,
}: {
  initial: WorkCenterListResponse;
  services: { id: string; name: string }[];
  staff: { id: string; name: string | null; email: string; role?: string | null }[];
  query: WorkCenterQuery;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [searchInput, setSearchInput] = useState(initialQuery.search);
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(
    Boolean(initialQuery.source !== "all" || initialQuery.dateFrom || initialQuery.dateTo || initialQuery.paymentStatus !== "all")
  );
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const serverKey = serializeWorkCenterQuery(initialQuery);
  const queryKey = serializeWorkCenterQuery(query);
  const skipServerSync = useRef(serverKey);
  const skipInitialFetch = useRef(true);

  useEffect(() => {
    if (skipServerSync.current === serverKey) return;
    skipServerSync.current = serverKey;
    skipInitialFetch.current = true;
    setQuery(initialQuery);
    setSearchInput(initialQuery.search);
    setData(initial);
  }, [serverKey, initialQuery, initial]);

  useEffect(() => {
    const next = searchInput.trim().slice(0, 80);
    if (next === query.search) return;
    const handle = window.setTimeout(() => {
      setQuery((current) => ({ ...current, search: next, page: 1 }));
    }, WORK_CENTER_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [searchInput, query.search]);

  useEffect(() => {
    const onPop = () => {
      const params = Object.fromEntries(new URLSearchParams(window.location.search).entries());
      const next = parseWorkCenterQuery(params);
      setSearchInput(next.search);
      setQuery(next);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    window.addEventListener("keydown", onKey);
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    return () => window.removeEventListener("keydown", onKey);
  }, [openMenuId]);

  useEffect(() => {
    rememberWorkCenterQuery(queryKey);
    const nextUrl = `${window.location.pathname}${queryKey ? `?${queryKey}` : ""}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (!skipInitialFetch.current && currentUrl !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }

    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      writeWorkListCache(queryKey, data);
      return;
    }

    const cached = readWorkListCache(queryKey, 20_000);
    if (cached) setData(cached.data);

    const controller = new AbortController();
    let ignore = false;
    const fresh = cached && Date.now() - cached.at < 4_000;
    if (fresh) {
      setLoading(false);
      setError(null);
      return () => controller.abort();
    }

    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const response = await fetch(
          `/api/admin/work-center${queryKey ? `?${queryKey}` : ""}`,
          { signal: controller.signal, cache: "no-store" }
        );
        if (!response.ok) throw new Error("request failed");
        const next = (await response.json()) as WorkCenterListResponse;
        if (ignore) return;
        writeWorkListCache(queryKey, next);
        setData(next);
      } catch (err) {
        if (ignore || (err as Error).name === "AbortError") return;
        setError("Could not refresh work items. Showing the last results.");
      } finally {
        if (!ignore) setLoading(false);
      }
    })();

    return () => {
      ignore = true;
      controller.abort();
    };
    // data is intentionally read only for the initial cache seed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey, refreshToken]);

  function refresh() {
    invalidateWorkListCache();
    setOpenMenuId(null);
    setRefreshToken((value) => value + 1);
  }

  const items = data.items;
  const total = data.total;
  const page = query.page;
  const totalPages = Math.max(data.totalPages, 1);
  const tab = query.tab;

  return (
    <AdminPageShell
      title="Work Center"
      description="Manage every customer booking, case, and service from one place."
      actions={
        <>
          <Link
            href="/admin/calendar"
            prefetch
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DCE6F5] bg-white px-3 text-sm font-semibold text-siam-ink hover:bg-siam-surface"
          >
            <CalendarDays className="h-4 w-4 text-siam-blue" aria-hidden />
            Calendar
          </Link>
          <Link
            href="/admin/jobs/new"
            prefetch
            className="inline-flex h-10 items-center rounded-xl bg-siam-yellow px-4 text-sm font-bold text-siam-navy shadow-soft"
          >
            + New Job
          </Link>
        </>
      }
    >
      <div className="flex gap-1 overflow-x-auto rounded-2xl border border-[#DCE6F5] bg-white p-1.5 shadow-soft">
        {WORK_CENTER_TABS.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setQuery((current) => ({ ...current, tab: item.id, page: 1 }))}
              className={cn(
                "shrink-0 rounded-xl px-3 py-2 text-sm font-semibold transition-colors duration-premium",
                active
                  ? "bg-siam-blue text-white shadow-soft"
                  : "text-siam-ink-muted hover:bg-siam-surface hover:text-siam-ink"
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-2xl border border-[#DCE6F5] bg-white p-3 shadow-soft sm:p-4">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <label className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-siam-ink-muted" />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search customer, case ID, email, phone, service..."
              className="h-11 w-full rounded-xl border border-[#DCE6F5] bg-siam-admin-bg/40 pl-10 pr-10 text-sm text-siam-ink outline-none ring-siam-blue focus:ring-2"
              aria-label="Search work"
            />
            {searchInput ? (
              <button
                type="button"
                className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-siam-ink-muted hover:bg-siam-surface"
                aria-label="Clear search"
                onClick={() => setSearchInput("")}
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </label>

          <select
            value={query.serviceId}
            onChange={(event) =>
              setQuery((current) => ({ ...current, serviceId: event.target.value, page: 1 }))
            }
            className="h-11 rounded-xl border border-[#DCE6F5] bg-white px-3 text-sm text-siam-ink"
            aria-label="Service"
          >
            <option value="all">All services</option>
            <option value="other">Other</option>
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name}
              </option>
            ))}
          </select>

          <select
            value={query.staffId}
            onChange={(event) =>
              setQuery((current) => ({ ...current, staffId: event.target.value, page: 1 }))
            }
            className="h-11 rounded-xl border border-[#DCE6F5] bg-white px-3 text-sm text-siam-ink"
            aria-label="Staff"
          >
            <option value="all">All staff</option>
            {staff.map((person) => (
              <option key={person.id} value={person.id}>
                {person.role === "freelancer"
                  ? `${person.name || person.email} (freelancer)`
                  : person.name || person.email}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setMoreOpen((open) => !open)}
            className="inline-flex h-11 items-center justify-center gap-1 rounded-xl border border-[#DCE6F5] px-3 text-sm font-semibold text-siam-ink hover:bg-siam-surface"
            aria-expanded={moreOpen}
          >
            More Filters
            <ChevronDown className={cn("h-4 w-4 transition-transform", moreOpen && "rotate-180")} />
          </button>
        </div>

        {moreOpen ? (
          <div className="mt-3 grid gap-2 border-t border-[#DCE6F5] pt-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-semibold text-siam-ink-muted">
              Payment
              <select
                value={query.paymentStatus}
                onChange={(event) =>
                  setQuery((current) => ({
                    ...current,
                    paymentStatus: event.target.value as WorkCenterQuery["paymentStatus"],
                    page: 1,
                  }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE6F5] px-3 text-sm text-siam-ink"
              >
                <option value="all">Any payment</option>
                <option value="unpaid">Unpaid</option>
                <option value="partial">Partial</option>
                <option value="paid">Paid</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-siam-ink-muted">
              Booking source
              <select
                value={query.source}
                onChange={(event) =>
                  setQuery((current) => ({ ...current, source: event.target.value, page: 1 }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE6F5] px-3 text-sm text-siam-ink"
              >
                <option value="all">Any source</option>
                {LEAD_SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {LEAD_SOURCE_LABELS[source]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-siam-ink-muted">
              From
              <input
                type="date"
                value={query.dateFrom}
                onChange={(event) =>
                  setQuery((current) => ({ ...current, dateFrom: event.target.value, page: 1 }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE6F5] px-3 text-sm text-siam-ink"
              />
            </label>
            <label className="text-xs font-semibold text-siam-ink-muted">
              To
              <input
                type="date"
                value={query.dateTo}
                onChange={(event) =>
                  setQuery((current) => ({ ...current, dateTo: event.target.value, page: 1 }))
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE6F5] px-3 text-sm text-siam-ink"
              />
            </label>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={cn("text-sm text-siam-ink-muted", loading && "opacity-60")} aria-live="polite">
          {loading ? "Updating… " : null}
          {total.toLocaleString()} work item{total === 1 ? "" : "s"}
          {tab === "needs_action" ? " needing attention" : ""}
        </p>
        <label className="flex items-center gap-2 text-sm text-siam-ink-muted">
          Rows
          <select
            value={query.pageSize}
            aria-label="Rows per page"
            onChange={(event) =>
              setQuery((current) => ({
                ...current,
                pageSize: normalizePageSize(event.target.value),
                page: 1,
              }))
            }
            className="h-9 rounded-lg border border-[#DCE6F5] bg-white px-2 text-sm text-siam-ink"
          >
            {WORK_CENTER_PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <div
        className={cn(
          "hidden overflow-x-auto rounded-2xl border border-[#DCE6F5] bg-white shadow-soft md:block",
          loading && "opacity-70"
        )}
      >
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#DCE6F5] text-xs uppercase tracking-wide text-siam-ink-muted">
              <th className="px-4 py-3 font-semibold">Customer</th>
              <th className="px-3 py-3 font-semibold">Work ID</th>
              <th className="px-3 py-3 font-semibold">Service</th>
              <th className="px-3 py-3 font-semibold">Status</th>
              <th className="px-3 py-3 font-semibold">Payment</th>
              <th className="px-3 py-3 font-semibold">Assigned</th>
              <th className="px-3 py-3 font-semibold">Updated</th>
              <th className="px-4 py-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE6F5]">
            {items.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-10 text-center text-siam-ink-muted">
                  No work matches these filters.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <WorkRow
                  key={item.id}
                  item={item}
                  staff={staff}
                  menuOpen={openMenuId === item.id}
                  onToggleMenu={() => setOpenMenuId((id) => (id === item.id ? null : item.id))}
                  onCloseMenu={() => setOpenMenuId(null)}
                  onChanged={refresh}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {items.length === 0 ? (
          <li className="rounded-2xl border border-[#DCE6F5] bg-white p-6 text-center text-sm text-siam-ink-muted shadow-soft">
            No work matches these filters.
          </li>
        ) : (
          items.map((item) => (
            <li key={item.id} className="rounded-2xl border border-[#DCE6F5] bg-white p-4 shadow-soft">
              <CaseOpenLink id={item.id} className="block">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-siam-ink">{item.customerName}</p>
                    <p className="mt-0.5 text-sm text-siam-ink-muted">{item.serviceName}</p>
                    <p className="mt-0.5 font-mono text-xs text-siam-ink-muted">{item.caseNumber}</p>
                  </div>
                  <WorkStatusBadge status={item.status} />
                </div>
                {item.primaryAction ? (
                  <p className="mt-2 text-xs font-medium text-amber-700">{item.primaryAction}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2 text-xs text-siam-ink-muted">
                  <span
                    className={cn(
                      "rounded-lg px-2 py-0.5 font-semibold",
                      PAYMENT_TONE_CLASS[item.paymentStatus]
                    )}
                  >
                    {paymentLabel(item.paymentStatus)}
                  </span>
                  <span>{item.assignedStaff?.name || item.assignedStaff?.email || "Unassigned"}</span>
                  <span>{formatUpdated(item.updatedAt)}</span>
                </div>
              </CaseOpenLink>
              <CaseOpenLink
                id={item.id}
                className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-xl bg-siam-blue text-sm font-semibold text-white"
              >
                Open
              </CaseOpenLink>
            </li>
          ))
        )}
      </ul>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setQuery((current) => ({ ...current, page: page - 1 }))}
            className="h-10 rounded-xl border border-[#DCE6F5] px-4 text-sm font-semibold disabled:opacity-40"
          >
            Previous
          </button>
          <p className="text-sm text-siam-ink-muted">
            Page {page} of {totalPages}
          </p>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setQuery((current) => ({ ...current, page: page + 1 }))}
            className="h-10 rounded-xl border border-[#DCE6F5] px-4 text-sm font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      ) : null}
    </AdminPageShell>
  );
}
