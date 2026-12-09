"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, RotateCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { getPathname, useRouter } from "@/i18n/navigation";
import { AdminPageShell } from "@/components/admin/AdminPageShell";
import { warmAdminHref } from "@/components/admin/work-center/CaseOpenLink";
import { WorkCenterSearchBox } from "@/components/admin/work-center/WorkCenterSearchBox";
import { WorkCenterTable, type RowHandlers } from "@/components/admin/work-center/WorkCenterTable";
import type { StaffOption } from "@/components/admin/work-center/AssignCell";
import {
  invalidateWorkListCache,
  readWorkListCache,
  writeWorkListCache,
  type WorkCenterListResponse,
} from "@/components/admin/work-center/list-cache";
import { rememberWorkCenterQuery } from "@/components/admin/work-center/query-memory";
import {
  WORK_CENTER_PAGE_SIZES,
  WORK_CENTER_TABS,
  defaultSortDir,
  normalizePageSize,
  parseWorkCenterQuery,
  serializeWorkCenterQuery,
  type WorkCenterPaymentFilter,
  type WorkCenterQuery,
  type WorkCenterSort,
} from "@/lib/admin/work-center";
import { LEAD_SOURCES, LEAD_SOURCE_LABELS, formatThb } from "@/lib/jobs/intake";
import type { WorkCenterItem } from "@/data-access/work-center";
import { cn } from "@/lib/utils";

type HistoryMode = "push" | "replace" | "none";

const FIELD_CLASS = "h-11 rounded-xl border border-[#DCE6F5] bg-white px-3 text-sm text-siam-ink";

function isTypingTarget(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return (
    el.isContentEditable ||
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT"
  );
}

/** Rows of whichever layout (table or cards) is currently visible. */
function visibleRows(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>("[data-work-row]")).filter(
    (row) => row.offsetParent !== null
  );
}

export function WorkCenterClient({
  initial,
  services,
  staff,
  query: initialQuery,
}: {
  initial: WorkCenterListResponse;
  services: { id: string; name: string }[];
  staff: StaffOption[];
  query: WorkCenterQuery;
}) {
  const t = useTranslations("adminWorkCenter");
  const locale = useLocale();
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [moreOpen, setMoreOpen] = useState(
    Boolean(
      initialQuery.source !== "all" ||
        initialQuery.dateFrom ||
        initialQuery.dateTo ||
        (initialQuery.paymentStatus !== "all" && initialQuery.paymentStatus !== "outstanding")
    )
  );
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const historyMode = useRef<HistoryMode>("none");
  const serverKey = serializeWorkCenterQuery(initialQuery);
  const queryKey = serializeWorkCenterQuery(query);
  const skipServerSync = useRef(serverKey);
  const skipInitialFetch = useRef(true);

  /** Change filters. Discrete changes add a history entry so Back restores the previous view. */
  const update = useCallback((patch: Partial<WorkCenterQuery>, mode: HistoryMode = "push") => {
    historyMode.current = mode;
    setQuery((current) => ({ ...current, page: 1, ...patch }));
  }, []);

  // The server re-rendered with new search params (e.g. sidebar link): adopt them.
  useEffect(() => {
    if (skipServerSync.current === serverKey) return;
    skipServerSync.current = serverKey;
    skipInitialFetch.current = true;
    historyMode.current = "none";
    setQuery(initialQuery);
    setData(initial);
  }, [serverKey, initialQuery, initial]);

  useEffect(() => {
    const onPop = () => {
      const params = Object.fromEntries(new URLSearchParams(window.location.search).entries());
      historyMode.current = "none";
      setQuery(parseWorkCenterQuery(params));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Close the row menu on Escape or a click outside it.
  useEffect(() => {
    if (!openMenuId) return;
    const close = () => setOpenMenuId(null);
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    function onPointer(event: PointerEvent) {
      const target = event.target as HTMLElement;
      if (target.closest('[role="dialog"][data-row-control], [aria-haspopup="dialog"]')) return;
      close();
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [openMenuId]);

  // Keyboard: "/" focuses search, j / k move between rows (Enter on a row opens it).
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.key === "/") {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (event.key !== "j" && event.key !== "k") return;
      const rows = visibleRows();
      if (rows.length === 0) return;
      event.preventDefault();
      const current = rows.findIndex((row) => row.contains(document.activeElement));
      const next =
        current === -1
          ? event.key === "j"
            ? 0
            : rows.length - 1
          : Math.min(rows.length - 1, Math.max(0, current + (event.key === "j" ? 1 : -1)));
      rows[next]?.focus();
      rows[next]?.scrollIntoView({ block: "nearest" });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Sync the URL and fetch. Previous rows stay on screen while the next page loads.
  useEffect(() => {
    rememberWorkCenterQuery(queryKey);
    const nextUrl = `${window.location.pathname}${queryKey ? `?${queryKey}` : ""}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (!skipInitialFetch.current && currentUrl !== nextUrl && historyMode.current !== "none") {
      if (historyMode.current === "push") window.history.pushState(null, "", nextUrl);
      else window.history.replaceState(null, "", nextUrl);
    }
    historyMode.current = "push";

    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      writeWorkListCache(queryKey, data);
      return;
    }

    const cached = readWorkListCache(queryKey, 20_000);
    if (cached) setData(cached.data);

    const controller = new AbortController();
    let ignore = false;
    if (cached && Date.now() - cached.at < 4_000) {
      setLoading(false);
      setError(false);
      return () => controller.abort();
    }

    setLoading(true);
    setError(false);
    void (async () => {
      try {
        const response = await fetch(
          `/api/admin/work-center${queryKey ? `?${queryKey}` : ""}`,
          { signal: controller.signal, cache: "no-store" }
        );
        if (!response.ok) throw new Error(`Work Center list responded ${response.status}`);
        const next = (await response.json()) as WorkCenterListResponse;
        if (ignore) return;
        writeWorkListCache(queryKey, next);
        setData(next);
      } catch (err) {
        if (ignore || (err as Error).name === "AbortError") return;
        console.error("[work-center] refresh failed", err);
        setError(true);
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

  const refresh = useCallback(() => {
    invalidateWorkListCache();
    setOpenMenuId(null);
    setRefreshToken((value) => value + 1);
  }, []);

  const handlers = useMemo<RowHandlers>(
    () => ({
      onOpen: (id, newTab) => {
        const href = `/admin/work-center/${id}`;
        if (newTab) {
          window.open(getPathname({ href, locale }), "_blank", "noopener");
          return;
        }
        warmAdminHref(href, (path) => router.prefetch(path));
        router.push(href);
      },
      onToggleMenu: (id) => setOpenMenuId((current) => (current === id ? null : id)),
      onCloseMenu: () => setOpenMenuId(null),
      onChanged: refresh,
      onAssigned: (caseId, assignedStaff) => {
        invalidateWorkListCache();
        setData((current) => ({
          ...current,
          items: current.items.map((item: WorkCenterItem) =>
            item.id === caseId
              ? {
                  ...item,
                  assignedStaff,
                  actions: assignedStaff
                    ? item.actions.filter((action) => action.code !== "unassigned")
                    : item.actions,
                }
              : item
          ),
        }));
      },
    }),
    [locale, refresh, router]
  );

  const commitSearch = useCallback((search: string) => update({ search }, "replace"), [update]);

  const onSort = useCallback(
    (column: WorkCenterSort) =>
      setQuery((current) => {
        historyMode.current = "push";
        const dir =
          current.sort === column
            ? current.dir === "asc"
              ? "desc"
              : "asc"
            : defaultSortDir(column);
        return { ...current, sort: column, dir, page: 1 };
      }),
    []
  );

  const filtersActive =
    Boolean(query.search) ||
    query.staffId !== "all" ||
    query.serviceId !== "all" ||
    query.paymentStatus !== "all" ||
    query.assigned !== "all" ||
    query.source !== "all" ||
    Boolean(query.dateFrom || query.dateTo);

  const clearFilters = () =>
    update({
      search: "",
      staffId: "all",
      serviceId: "all",
      paymentStatus: "all",
      assigned: "all",
      source: "all",
      dateFrom: "",
      dateTo: "",
    });

  const items = data.items;
  const total = data.total;
  const totalPages = Math.max(data.totalPages, 1);
  const showSkeleton = loading && items.length === 0;

  const emptyState = (
    <div className="space-y-3">
      <p>{filtersActive || query.tab !== "all" ? t("empty") : t("emptyNone")}</p>
      {filtersActive ? (
        <button
          type="button"
          onClick={clearFilters}
          className="inline-flex min-h-11 items-center rounded-xl border border-[#DCE6F5] px-4 text-sm font-semibold text-siam-ink hover:bg-siam-surface"
        >
          {t("clearFilters")}
        </button>
      ) : null}
    </div>
  );

  return (
    <AdminPageShell title={t("title")} description={t("description")}>
      <nav
        aria-label={t("tabsLabel")}
        className="flex gap-1 overflow-x-auto rounded-2xl border border-[#DCE6F5] bg-white p-1.5 shadow-soft md:flex-wrap md:overflow-visible"
      >
        {WORK_CENTER_TABS.map((item) => {
          const active = query.tab === item.id;
          const count = data.counts?.[item.id];
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => update({ tab: item.id })}
              className={cn(
                "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors duration-premium",
                active
                  ? "bg-siam-blue text-white shadow-soft"
                  : "text-siam-ink-muted hover:bg-siam-surface hover:text-siam-ink"
              )}
            >
              {t(`tabs.${item.id}`)}
              {typeof count === "number" ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 text-xs tabular-nums",
                    active
                      ? "bg-white/20 text-white"
                      : item.id === "needs_action" && count > 0
                        ? "bg-amber-100 text-amber-900"
                        : "bg-siam-surface text-siam-ink-muted"
                  )}
                >
                  {count.toLocaleString(locale === "th" ? "th-TH" : "en-US")}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      <div className="rounded-2xl border border-[#DCE6F5] bg-white p-3 shadow-soft sm:p-4">
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
          <WorkCenterSearchBox ref={searchRef} value={query.search} onCommit={commitSearch} />

          <div className="grid grid-cols-2 gap-2 sm:flex xl:contents">
            <select
              value={query.serviceId}
              onChange={(event) => update({ serviceId: event.target.value })}
              className={cn(FIELD_CLASS, "min-w-0 sm:flex-1 xl:w-48 xl:flex-none")}
              aria-label={t("serviceLabel")}
            >
              <option value="all">{t("allServices")}</option>
              <option value="other">{t("otherService")}</option>
              {services.map((service) => (
                <option key={service.id} value={service.id}>
                  {service.name}
                </option>
              ))}
            </select>

            <select
              value={query.staffId}
              onChange={(event) => update({ staffId: event.target.value })}
              className={cn(FIELD_CLASS, "min-w-0 sm:flex-1 xl:w-44 xl:flex-none")}
              aria-label={t("staffLabel")}
            >
              <option value="all">{t("allStaff")}</option>
              {staff.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.role === "freelancer"
                    ? t("freelancer", { name: person.name || person.email })
                    : person.name || person.email}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setMoreOpen((open) => !open)}
              className="col-span-2 inline-flex h-11 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-[#DCE6F5] px-3 text-sm font-semibold text-siam-ink hover:bg-siam-surface"
              aria-expanded={moreOpen}
              aria-controls="work-center-more-filters"
            >
              {t("moreFilters")}
              <ChevronDown className={cn("h-4 w-4 transition-transform", moreOpen && "rotate-180")} aria-hidden />
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label={t("quickFilters")}>
          <QuickChip
            active={query.assigned === "unassigned"}
            onClick={() => update({ assigned: query.assigned === "unassigned" ? "all" : "unassigned" })}
            tone="amber"
          >
            {t("quickUnassigned")}
          </QuickChip>
          <QuickChip
            active={query.paymentStatus === "outstanding"}
            onClick={() =>
              update({ paymentStatus: query.paymentStatus === "outstanding" ? "all" : "outstanding" })
            }
            tone="red"
          >
            {t("quickDue")}
          </QuickChip>
          {filtersActive ? (
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-9 rounded-full px-3 text-sm font-semibold text-siam-blue hover:underline"
            >
              {t("clearFilters")}
            </button>
          ) : null}
        </div>

        {moreOpen ? (
          <div
            id="work-center-more-filters"
            className="mt-3 grid gap-2 border-t border-[#DCE6F5] pt-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <label className="text-xs font-semibold text-siam-ink-muted">
              {t("paymentLabel")}
              <select
                value={query.paymentStatus}
                onChange={(event) =>
                  update({ paymentStatus: event.target.value as WorkCenterPaymentFilter })
                }
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE6F5] px-3 text-sm text-siam-ink"
              >
                <option value="all">{t("anyPayment")}</option>
                <option value="outstanding">{t("paymentOutstanding")}</option>
                <option value="unpaid">{t("paymentUnpaid")}</option>
                <option value="partial">{t("paymentPartial")}</option>
                <option value="paid">{t("paymentPaid")}</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-siam-ink-muted">
              {t("sourceLabel")}
              <select
                value={query.source}
                onChange={(event) => update({ source: event.target.value })}
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE6F5] px-3 text-sm text-siam-ink"
              >
                <option value="all">{t("anySource")}</option>
                {LEAD_SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {LEAD_SOURCE_LABELS[source]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold text-siam-ink-muted">
              {t("dateFrom")}
              <input
                type="date"
                value={query.dateFrom}
                onChange={(event) => update({ dateFrom: event.target.value })}
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE6F5] px-3 text-sm text-siam-ink"
              />
            </label>
            <label className="text-xs font-semibold text-siam-ink-muted">
              {t("dateTo")}
              <input
                type="date"
                value={query.dateTo}
                onChange={(event) => update({ dateTo: event.target.value })}
                className="mt-1 h-10 w-full rounded-xl border border-[#DCE6F5] px-3 text-sm text-siam-ink"
              />
            </label>
          </div>
        ) : null}
      </div>

      {data.summary && data.summary.bookedSatang > 0 ? (
        <dl
          aria-label={t("summary.label")}
          className={cn(
            "grid grid-cols-2 gap-2 sm:grid-cols-4",
            loading && "opacity-60"
          )}
        >
          {(
            [
              ["booked", data.summary.bookedSatang, "text-siam-ink"],
              ["collected", data.summary.collectedSatang, "text-emerald-700"],
              ["remaining", data.summary.outstandingSatang, "text-red-700"],
              ["pending", data.summary.pendingSatang, "text-sky-700"],
            ] as const
          ).map(([key, amount, tone]) => (
            <div key={key} className="rounded-xl border border-[#DCE6F5] bg-white px-3 py-2">
              <dt className="text-xs text-siam-ink-muted">{t(`summary.${key}`)}</dt>
              <dd className={cn("text-base font-semibold tabular-nums", tone)}>{formatThb(amount)}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <p className={cn("text-sm text-siam-ink-muted", loading && "opacity-60")} aria-live="polite">
            {loading ? `${t("updating")} ` : null}
            {t("itemsCount", { count: total })}
          </p>
          <p className="hidden text-xs text-siam-ink-muted lg:block">{t("shortcuts")}</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-siam-ink-muted">
          {t("rows")}
          <select
            value={query.pageSize}
            aria-label={t("rowsPerPage")}
            onChange={(event) => update({ pageSize: normalizePageSize(event.target.value) })}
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
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800"
        >
          {t("refreshError")}
          <button
            type="button"
            onClick={refresh}
            className="inline-flex min-h-9 items-center gap-1 rounded-lg px-3 font-semibold hover:bg-red-100"
          >
            <RotateCw className="h-4 w-4" aria-hidden />
            {t("retry")}
          </button>
        </div>
      ) : null}

      <WorkCenterTable
        items={items}
        staff={staff}
        locale={locale}
        sort={query.sort}
        dir={query.dir}
        onSort={onSort}
        openMenuId={openMenuId}
        handlers={handlers}
        loading={loading}
        showSkeleton={showSkeleton}
        emptyState={emptyState}
      />

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={query.page <= 1}
            onClick={() => update({ page: query.page - 1 })}
            className="min-h-11 rounded-xl border border-[#DCE6F5] px-4 text-sm font-semibold disabled:opacity-40"
          >
            {t("previous")}
          </button>
          <p className="text-sm text-siam-ink-muted">
            {t("pageOf", { page: query.page, total: totalPages })}
          </p>
          <button
            type="button"
            disabled={query.page >= totalPages}
            onClick={() => update({ page: query.page + 1 })}
            className="min-h-11 rounded-xl border border-[#DCE6F5] px-4 text-sm font-semibold disabled:opacity-40"
          >
            {t("next")}
          </button>
        </div>
      ) : null}
    </AdminPageShell>
  );
}

function QuickChip({
  active,
  onClick,
  tone,
  children,
}: {
  active: boolean;
  onClick: () => void;
  tone: "amber" | "red";
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors",
        active
          ? tone === "amber"
            ? "border-amber-400 bg-amber-100 text-amber-900"
            : "border-red-300 bg-red-100 text-red-900"
          : "border-[#DCE6F5] bg-white text-siam-ink-muted hover:bg-siam-surface hover:text-siam-ink"
      )}
    >
      <span
        aria-hidden
        className={cn("h-2 w-2 rounded-full", tone === "amber" ? "bg-amber-500" : "bg-red-500")}
      />
      {children}
    </button>
  );
}
