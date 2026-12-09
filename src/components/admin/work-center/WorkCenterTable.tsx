"use client";

import { memo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, MoreHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { CaseOpenLink } from "@/components/admin/work-center/CaseOpenLink";
import { AssignCell, type StaffOption } from "@/components/admin/work-center/AssignCell";
import { PaymentBadge, WorkStatusBadge } from "@/components/admin/work-center/WorkStatusBadge";
import { WorkRowMenu } from "@/components/admin/work-center/WorkRowMenu";
import type { WorkCenterItem } from "@/data-access/work-center";
import {
  formatWorkDateTime,
  type WorkCenterSort,
  type WorkCenterSortDir,
} from "@/lib/admin/work-center";
import { cn } from "@/lib/utils";

type Translate = ReturnType<typeof useTranslations<"adminWorkCenter">>;

/** Interactive children handle their own clicks; the row should not also navigate. */
const ROW_CONTROL_SELECTOR = "a, button, select, input, label, textarea, [data-row-control]";

export type RowHandlers = {
  onOpen: (id: string, newTab: boolean) => void;
  onToggleMenu: (id: string) => void;
  onCloseMenu: () => void;
  onChanged: () => void;
  onAssigned: (caseId: string, staff: WorkCenterItem["assignedStaff"]) => void;
};

/**
 * Short reason the item needs attention. Unassigned and payment are left out because the
 * Assigned and Payment columns already show them as badges.
 */
function attentionHint(t: Translate, item: WorkCenterItem) {
  const hint = item.actions.find((action) => action.code !== "unassigned" && action.code !== "payment");
  if (!hint) return null;
  const text =
    hint.code === "quote" && item.status === "custom_quote_required"
      ? t("hints.custom_quote")
      : t(`hints.${hint.code as "review"}`);
  return { text, tone: hint.tone };
}

const HINT_TONE = {
  danger: "text-red-700 dark:text-red-300",
  warning: "text-amber-700 dark:text-amber-300",
  info: "text-sky-700 dark:text-sky-300",
} as const;

function rowClick(event: MouseEvent<HTMLElement>, id: string, onOpen: RowHandlers["onOpen"]) {
  const target = event.target as HTMLElement;
  if (target.closest(ROW_CONTROL_SELECTOR)) return;
  if (window.getSelection()?.toString()) return; // let staff copy text from a row
  onOpen(id, event.metaKey || event.ctrlKey || event.button === 1);
}

function rowKey(event: KeyboardEvent<HTMLElement>, id: string, onOpen: RowHandlers["onOpen"]) {
  if (event.key === "Enter" && event.target === event.currentTarget) {
    event.preventDefault();
    onOpen(id, event.metaKey || event.ctrlKey);
  }
}

function useMenuPosition() {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [style, setStyle] = useState<CSSProperties>();
  function measure() {
    const rect = anchorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuWidth = 256;
    const estimatedHeight = 320;
    const openUp = rect.bottom + estimatedHeight > window.innerHeight;
    setStyle({
      position: "fixed",
      top: openUp ? Math.max(8, rect.top - estimatedHeight) : rect.bottom + 4,
      left: Math.min(Math.max(8, rect.right - menuWidth), Math.max(8, window.innerWidth - menuWidth - 8)),
      marginTop: 0,
    });
  }
  return { anchorRef, style, measure };
}

const WorkRow = memo(function WorkRow({
  item,
  staff,
  menuOpen,
  locale,
  handlers,
}: {
  item: WorkCenterItem;
  staff: StaffOption[];
  menuOpen: boolean;
  locale: string;
  handlers: RowHandlers;
}) {
  const t = useTranslations("adminWorkCenter");
  const { anchorRef, style, measure } = useMenuPosition();
  const hint = attentionHint(t, item);

  return (
    <tr
      data-work-row
      tabIndex={0}
      aria-label={t("openRow", { customer: item.customerName })}
      onClick={(event) => rowClick(event, item.id, handlers.onOpen)}
      onAuxClick={(event) => event.button === 1 && rowClick(event, item.id, handlers.onOpen)}
      onKeyDown={(event) => rowKey(event, item.id, handlers.onOpen)}
      className="group cursor-pointer outline-none transition-colors hover:bg-siam-surface/60 focus-visible:bg-siam-surface/80 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-siam-blue"
    >
      <td className="px-4 py-3 align-top">
        <CaseOpenLink id={item.id} className="font-semibold text-siam-ink hover:text-siam-blue">
          {item.customerName}
        </CaseOpenLink>
        <p className="mt-0.5 truncate text-xs text-siam-ink-muted">
          {[item.customerEmail, item.customerPhone].filter(Boolean).join(" · ") || "—"}
        </p>
        {/* Narrower screens fold Service and Work ID into this cell instead of their own columns. */}
        <p className="mt-0.5 text-xs text-siam-ink xl:hidden">{item.serviceName}</p>
        <p className="mt-0.5 font-mono text-xs text-siam-ink-muted 2xl:hidden">{item.caseNumber}</p>
        {hint ? <p className={cn("mt-1 text-xs font-medium", HINT_TONE[hint.tone])}>{hint.text}</p> : null}
      </td>
      <td className="hidden px-3 py-3 align-top font-mono text-xs text-siam-ink 2xl:table-cell">
        {item.caseNumber}
      </td>
      <td className="hidden px-3 py-3 align-top text-siam-ink xl:table-cell">
        <span className="line-clamp-2" title={item.serviceName}>
          {item.serviceName}
        </span>
      </td>
      <td className="px-3 py-3 align-top">
        <WorkStatusBadge stage={item.stage} status={item.status} />
      </td>
      <td className="px-3 py-3 align-top">
        <PaymentBadge
          state={item.paymentDisplay}
          totalSatang={item.totalSatang}
          paidSatang={item.paidSatang}
          dueSatang={item.dueSatang}
          depositSatang={item.depositSatang}
          depositState={item.depositState}
          pendingSatang={item.pendingSatang}
        />
      </td>
      <td className="px-2 py-2 align-top">
        <AssignCell item={item} staff={staff} onAssigned={handlers.onAssigned} />
      </td>
      <td className="hidden whitespace-nowrap px-3 py-3 align-top text-siam-ink-muted xl:table-cell">
        <time dateTime={item.updatedAt}>{formatWorkDateTime(item.updatedAt, { locale })}</time>
      </td>
      <td className="relative px-3 py-2 text-right align-top">
        <button
          ref={anchorRef}
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#DCE6F5] text-siam-ink-muted hover:bg-siam-surface"
          aria-label={t("moreActions", { customer: item.customerName })}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          onClick={() => {
            measure();
            handlers.onToggleMenu(item.id);
          }}
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
        {menuOpen ? (
          <WorkRowMenu
            item={item}
            staff={staff}
            onChanged={handlers.onChanged}
            onClose={handlers.onCloseMenu}
            style={style}
          />
        ) : null}
      </td>
    </tr>
  );
});

const WorkCard = memo(function WorkCard({
  item,
  staff,
  locale,
  handlers,
}: {
  item: WorkCenterItem;
  staff: StaffOption[];
  locale: string;
  handlers: RowHandlers;
}) {
  const t = useTranslations("adminWorkCenter");
  const hint = attentionHint(t, item);
  return (
    <li
      data-work-row
      tabIndex={0}
      aria-label={t("openRow", { customer: item.customerName })}
      onClick={(event) => rowClick(event, item.id, handlers.onOpen)}
      onKeyDown={(event) => rowKey(event, item.id, handlers.onOpen)}
      className="cursor-pointer rounded-2xl border border-[#DCE6F5] bg-white p-4 shadow-soft outline-none focus-visible:ring-2 focus-visible:ring-siam-blue"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <CaseOpenLink id={item.id} className="block truncate font-semibold text-siam-ink">
            {item.customerName}
          </CaseOpenLink>
          <p className="mt-0.5 text-sm text-siam-ink-muted">{item.serviceName}</p>
          <p className="mt-0.5 font-mono text-xs text-siam-ink-muted">{item.caseNumber}</p>
        </div>
        <WorkStatusBadge stage={item.stage} status={item.status} />
      </div>
      {hint ? <p className={cn("mt-2 text-xs font-medium", HINT_TONE[hint.tone])}>{hint.text}</p> : null}
      <div className="mt-3 flex items-center justify-between gap-3">
        <PaymentBadge
          state={item.paymentDisplay}
          totalSatang={item.totalSatang}
          paidSatang={item.paidSatang}
          dueSatang={item.dueSatang}
          depositSatang={item.depositSatang}
          depositState={item.depositState}
          pendingSatang={item.pendingSatang}
        />
        <time dateTime={item.updatedAt} className="text-xs text-siam-ink-muted">
          {formatWorkDateTime(item.updatedAt, { locale })}
        </time>
      </div>
      <div className="mt-3">
        <AssignCell item={item} staff={staff} onAssigned={handlers.onAssigned} compact />
      </div>
    </li>
  );
});

function SortHeader({
  column,
  label,
  sort,
  dir,
  onSort,
  className,
}: {
  column: WorkCenterSort;
  label: string;
  sort: WorkCenterSort;
  dir: WorkCenterSortDir;
  onSort: (column: WorkCenterSort) => void;
  className?: string;
}) {
  const t = useTranslations("adminWorkCenter");
  const active = sort === column;
  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}
      className={cn("px-3 py-2 font-semibold", className)}
    >
      <button
        type="button"
        onClick={() => onSort(column)}
        aria-label={t("sortBy", { column: label })}
        className={cn(
          "-mx-1 inline-flex min-h-9 items-center gap-1 rounded-md px-1 uppercase tracking-wide hover:text-siam-ink",
          active && "text-siam-ink"
        )}
      >
        {label}
        <Icon className={cn("h-3.5 w-3.5", !active && "opacity-40")} aria-hidden />
      </button>
    </th>
  );
}

function SkeletonRows({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <tr key={index} aria-hidden>
          <td className="px-4 py-4">
            <div className="h-4 w-40 animate-pulse rounded bg-[#EEF3FA]" />
            <div className="mt-2 h-3 w-56 animate-pulse rounded bg-[#F3F6FB]" />
          </td>
          <td className="hidden px-3 py-4 2xl:table-cell">
            <div className="h-3 w-28 animate-pulse rounded bg-[#EEF3FA]" />
          </td>
          <td className="hidden px-3 py-4 xl:table-cell">
            <div className="h-4 w-24 animate-pulse rounded bg-[#EEF3FA]" />
          </td>
          {[20, 16, 28].map((w, i) => (
            <td key={i} className="px-3 py-4">
              <div className="h-4 animate-pulse rounded bg-[#EEF3FA]" style={{ width: `${w * 4}px` }} />
            </td>
          ))}
          <td className="hidden px-3 py-4 xl:table-cell">
            <div className="h-3 w-24 animate-pulse rounded bg-[#EEF3FA]" />
          </td>
          <td className="px-3 py-4" />
        </tr>
      ))}
    </>
  );
}

export function WorkCenterTable({
  items,
  staff,
  locale,
  sort,
  dir,
  onSort,
  openMenuId,
  handlers,
  loading,
  showSkeleton,
  emptyState,
}: {
  items: WorkCenterItem[];
  staff: StaffOption[];
  locale: string;
  sort: WorkCenterSort;
  dir: WorkCenterSortDir;
  onSort: (column: WorkCenterSort) => void;
  openMenuId: string | null;
  handlers: RowHandlers;
  loading: boolean;
  showSkeleton: boolean;
  emptyState: ReactNode;
}) {
  const t = useTranslations("adminWorkCenter");
  const header = { sort, dir, onSort };
  return (
    <>
      <div
        aria-busy={loading}
        className={cn(
          "hidden overflow-x-auto rounded-2xl border border-[#DCE6F5] bg-white shadow-soft transition-opacity lg:block",
          loading && !showSkeleton && "opacity-70"
        )}
      >
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[#DCE6F5] text-xs uppercase tracking-wide text-siam-ink-muted">
              <SortHeader column="customer" label={t("columns.customer")} {...header} className="px-4" />
              <SortHeader column="caseNumber" label={t("columns.workId")} {...header} className="hidden w-36 2xl:table-cell" />
              <SortHeader column="service" label={t("columns.service")} {...header} className="hidden w-32 xl:table-cell" />
              <th scope="col" className="w-32 px-3 py-2 font-semibold">
                {t("columns.status")}
              </th>
              <SortHeader column="due" label={t("columns.payment")} {...header} className="w-28" />
              <th scope="col" className="w-40 px-3 py-2 font-semibold">
                {t("columns.assigned")}
              </th>
              <SortHeader column="updated" label={t("columns.updated")} {...header} className="hidden w-32 xl:table-cell" />
              <th scope="col" className="w-16 px-3 py-2 text-right font-semibold">
                <span className="sr-only">{t("columns.actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE6F5]">
            {showSkeleton ? (
              <SkeletonRows count={8} />
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-siam-ink-muted">
                  {emptyState}
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <WorkRow
                  key={item.id}
                  item={item}
                  staff={staff}
                  locale={locale}
                  menuOpen={openMenuId === item.id}
                  handlers={handlers}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Cards below 1024px; two per row only where the sidebar leaves room. */}
      <ul className={cn("grid gap-3 sm:grid-cols-2 md:grid-cols-1 min-[900px]:grid-cols-2 lg:hidden", loading && !showSkeleton && "opacity-70")} aria-busy={loading}>
        {showSkeleton ? (
          Array.from({ length: 4 }, (_, index) => (
            <li key={index} aria-hidden className="h-36 animate-pulse rounded-2xl border border-[#DCE6F5] bg-[#F3F6FB]" />
          ))
        ) : items.length === 0 ? (
          <li className="rounded-2xl border border-[#DCE6F5] bg-white p-6 text-center text-sm text-siam-ink-muted shadow-soft sm:col-span-2 md:col-span-1 min-[900px]:col-span-2">
            {emptyState}
          </li>
        ) : (
          items.map((item) => (
            <WorkCard key={item.id} item={item} staff={staff} locale={locale} handlers={handlers} />
          ))
        )}
      </ul>
    </>
  );
}

