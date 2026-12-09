"use client";

import { useEffect, useRef, useState, useTransition, type CSSProperties } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { updateCaseStatus } from "@/actions/case";
import { markServiceJobPaid } from "@/actions/admin";
import { reassignWorkItemAction } from "@/actions/work-center";
import type { WorkCenterItem } from "@/data-access/work-center";
import { invalidateWorkListCache } from "@/components/admin/work-center/list-cache";
import type { StaffOption } from "@/components/admin/work-center/AssignCell";
import {
  CASE_STATUS_LABELS,
  CASE_STATUS_TRANSITIONS,
  canTransitionCaseStatus,
} from "@/lib/domain/case-status";
import { formatWorkDateTime, isDestructiveCaseStatus } from "@/lib/admin/work-center";
import type { CaseStatus } from "@prisma/client";

export function WorkRowMenu({
  item,
  staff,
  onChanged,
  onClose,
  style,
}: {
  item: WorkCenterItem;
  staff: StaffOption[];
  onChanged: () => void;
  onClose: () => void;
  style?: CSSProperties;
}) {
  const t = useTranslations("adminWorkCenter");
  const locale = useLocale() === "th" ? "th" : "en";
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const statusOptions = (Object.keys(CASE_STATUS_TRANSITIONS) as CaseStatus[]).filter(
    (status) => status === item.status || canTransitionCaseStatus(item.status, status)
  );

  // Move focus into the menu so keyboard users land on its first control.
  useEffect(() => {
    panelRef.current?.querySelector<HTMLElement>("select, button, a")?.focus();
  }, []);

  function finish() {
    invalidateWorkListCache();
    onChanged();
  }

  function changeStatus(status: CaseStatus) {
    if (status === item.status) return;
    const label = CASE_STATUS_LABELS[status]?.[locale] ?? status;
    if (isDestructiveCaseStatus(status)) {
      const confirmed = window.confirm(t("menu.statusConfirm", { status: label }));
      if (!confirmed) return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await updateCaseStatus(item.id, status);
        finish();
      } catch (err) {
        console.error("[work-center] status change failed", err);
        setError(t("menu.statusError"));
      }
    });
  }

  function changeStaff(userId: string) {
    setError(null);
    startTransition(async () => {
      const result = await reassignWorkItemAction({ caseId: item.id, userId: userId || null });
      if (!result.ok) {
        setError(t("assignError"));
        return;
      }
      finish();
    });
  }

  function markPaid() {
    const confirmed = window.confirm(t("menu.markPaidConfirm"));
    if (!confirmed) return;
    setError(null);
    startTransition(async () => {
      const result = await markServiceJobPaid(item.id);
      if (!result.success) {
        console.error("[work-center] mark paid failed", result.error);
        setError(t("menu.paymentError"));
        return;
      }
      finish();
    });
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={t("moreActions", { customer: item.customerName })}
      style={style}
      data-row-control
      className="z-50 mt-1 w-64 rounded-xl border border-[#DCE6F5] bg-white p-2 text-left shadow-card"
    >
      <p className="px-2 py-1.5 text-xs text-siam-ink-muted">
        {item.scheduledAt
          ? t("menu.appointment", { when: formatWorkDateTime(item.scheduledAt, { locale }) })
          : t("menu.noAppointment")}
      </p>
      <label className="block px-2 py-1 text-xs font-semibold text-siam-ink-muted">
        {t("menu.assign")}
        <select
          className="mt-1 h-9 w-full rounded-lg border border-[#DCE6F5] bg-white px-2 text-sm text-siam-ink"
          value={item.assignedStaff?.id ?? ""}
          disabled={pending}
          onChange={(event) => changeStaff(event.target.value)}
        >
          <option value="">{t("unassigned")}</option>
          {staff.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name || person.email}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-1 block px-2 py-1 text-xs font-semibold text-siam-ink-muted">
        {t("menu.status")}
        <select
          className="mt-1 h-9 w-full rounded-lg border border-[#DCE6F5] bg-white px-2 text-sm text-siam-ink"
          value={item.status}
          disabled={pending}
          onChange={(event) => changeStatus(event.target.value as CaseStatus)}
        >
          {statusOptions.map((status) => (
            <option key={status} value={status}>
              {CASE_STATUS_LABELS[status]?.[locale] ?? status}
            </option>
          ))}
        </select>
      </label>
      {item.paymentStatus !== "paid" ? (
        <button
          type="button"
          disabled={pending}
          onClick={markPaid}
          className="mt-1 block min-h-11 w-full rounded-lg px-2 py-2 text-left text-sm font-semibold text-siam-ink hover:bg-siam-surface disabled:opacity-50"
        >
          {t("menu.markPaid")}
        </button>
      ) : null}
      {error ? (
        <p className="px-2 py-1 text-xs text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <div className="my-1 border-t border-[#DCE6F5]" />
      <Link
        href={`/admin/work-center/${item.id}`}
        className="block rounded-lg px-2 py-2 text-sm hover:bg-siam-surface"
        onClick={onClose}
      >
        {t("menu.openWork")}
      </Link>
      <Link
        href={`/admin/jobs/${item.id}`}
        className="block rounded-lg px-2 py-2 text-sm hover:bg-siam-surface"
        onClick={onClose}
      >
        {t("menu.editJob")}
      </Link>
      <Link
        href={`/admin/calendar/new?caseId=${encodeURIComponent(item.id)}`}
        className="block rounded-lg px-2 py-2 text-sm hover:bg-siam-surface"
        onClick={onClose}
      >
        {item.scheduledAt ? t("menu.viewAppointment") : t("menu.scheduleAppointment")}
      </Link>
      <Link
        href={`/admin/invoices/new?caseId=${encodeURIComponent(item.id)}`}
        className="block rounded-lg px-2 py-2 text-sm hover:bg-siam-surface"
        onClick={onClose}
      >
        {t("menu.createInvoice")}
      </Link>
      {pending ? <p className="px-2 py-1 text-xs text-siam-ink-muted">{t("menu.saving")}</p> : null}
    </div>
  );
}
