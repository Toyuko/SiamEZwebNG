"use client";

import { useState, useTransition, type CSSProperties } from "react";
import { Link } from "@/i18n/navigation";
import { assignStaff, updateCaseStatus } from "@/actions/case";
import { markServiceJobPaid } from "@/actions/admin";
import type { WorkCenterItem } from "@/data-access/work-center";
import { invalidateWorkListCache } from "@/components/admin/work-center/list-cache";
import {
  CASE_STATUS_LABELS,
  CASE_STATUS_TRANSITIONS,
  canTransitionCaseStatus,
} from "@/lib/domain/case-status";
import { isDestructiveCaseStatus } from "@/lib/admin/work-center";
import type { CaseStatus } from "@prisma/client";

function formatWhen(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function WorkRowMenu({
  item,
  staff,
  onChanged,
  onClose,
  style,
}: {
  item: WorkCenterItem;
  staff: { id: string; name: string | null; email: string; role?: string | null }[];
  onChanged: () => void;
  onClose: () => void;
  style?: CSSProperties;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const statusOptions = (Object.keys(CASE_STATUS_TRANSITIONS) as CaseStatus[]).filter(
    (status) => status === item.status || canTransitionCaseStatus(item.status, status)
  );

  function finish() {
    invalidateWorkListCache();
    onChanged();
  }

  function changeStatus(status: CaseStatus) {
    if (status === item.status) return;
    const label = CASE_STATUS_LABELS[status]?.en ?? status;
    if (isDestructiveCaseStatus(status)) {
      const confirmed = window.confirm(`Change this work item to ${label}?`);
      if (!confirmed) return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await updateCaseStatus(item.id, status);
        finish();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not update status");
      }
    });
  }

  function changeStaff(userId: string) {
    if (!userId) return;
    setError(null);
    startTransition(async () => {
      try {
        await assignStaff(item.id, userId, "support");
        finish();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not assign staff");
      }
    });
  }

  function markPaid() {
    const confirmed = window.confirm(
      "Mark this work item as paid? This records a payment and updates the invoice."
    );
    if (!confirmed) return;
    setError(null);
    startTransition(async () => {
      const result = await markServiceJobPaid(item.id);
      if (!result.success) {
        setError(result.error ?? "Could not update payment");
        return;
      }
      finish();
    });
  }

  return (
    <div
      style={style}
      className="z-50 mt-1 w-64 rounded-xl border border-[#DCE6F5] bg-white p-2 text-left shadow-card"
    >
      <p className="px-2 py-1.5 text-xs text-siam-ink-muted">
        {item.scheduledAt
          ? `Appointment ${formatWhen(item.scheduledAt)}`
          : "No appointment scheduled"}
      </p>
      <label className="block px-2 py-1 text-xs font-semibold text-siam-ink-muted">
        Assign
        <select
          className="mt-1 h-9 w-full rounded-lg border border-[#DCE6F5] bg-white px-2 text-sm text-siam-ink"
          value={item.assignedStaff?.id ?? ""}
          disabled={pending}
          onChange={(event) => changeStaff(event.target.value)}
        >
          <option value="">Unassigned</option>
          {staff.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name || person.email}
            </option>
          ))}
        </select>
      </label>
      <label className="mt-1 block px-2 py-1 text-xs font-semibold text-siam-ink-muted">
        Status
        <select
          className="mt-1 h-9 w-full rounded-lg border border-[#DCE6F5] bg-white px-2 text-sm text-siam-ink"
          value={item.status}
          disabled={pending}
          onChange={(event) => changeStatus(event.target.value as CaseStatus)}
        >
          {statusOptions.map((status) => (
            <option key={status} value={status}>
              {CASE_STATUS_LABELS[status]?.en ?? status}
            </option>
          ))}
        </select>
      </label>
      {item.paymentStatus !== "paid" ? (
        <button
          type="button"
          disabled={pending}
          onClick={markPaid}
          className="mt-1 block w-full rounded-lg px-2 py-2 text-left text-sm font-semibold text-siam-ink hover:bg-siam-surface disabled:opacity-50"
        >
          Mark paid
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
        Open work
      </Link>
      <Link
        href={`/admin/jobs/${item.id}`}
        className="block rounded-lg px-2 py-2 text-sm hover:bg-siam-surface"
        onClick={onClose}
      >
        Edit job details
      </Link>
      <Link
        href={`/admin/calendar/new?caseId=${encodeURIComponent(item.id)}`}
        className="block rounded-lg px-2 py-2 text-sm hover:bg-siam-surface"
        onClick={onClose}
      >
        {item.scheduledAt ? "View appointment" : "Schedule appointment"}
      </Link>
      <Link
        href={`/admin/invoices/new?caseId=${encodeURIComponent(item.id)}`}
        className="block rounded-lg px-2 py-2 text-sm hover:bg-siam-surface"
        onClick={onClose}
      >
        Create invoice
      </Link>
      {pending ? <p className="px-2 py-1 text-xs text-siam-ink-muted">Saving…</p> : null}
    </div>
  );
}
