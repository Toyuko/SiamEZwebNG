"use client";

import { memo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { reassignWorkItemAction } from "@/actions/work-center";
import type { WorkCenterItem } from "@/data-access/work-center";
import { cn } from "@/lib/utils";

export type StaffOption = { id: string; name: string | null; email: string; role?: string | null };

/**
 * Inline "Assigned" control. Looks like text (or an amber "Unassigned" badge) and is a real
 * <select>, so it works with keyboard and screen readers without a custom popover.
 * Updates optimistically and rolls back on error.
 */
export const AssignCell = memo(function AssignCell({
  item,
  staff,
  onAssigned,
  compact,
}: {
  item: WorkCenterItem;
  staff: StaffOption[];
  onAssigned: (caseId: string, staff: WorkCenterItem["assignedStaff"]) => void;
  compact?: boolean;
}) {
  const t = useTranslations("adminWorkCenter");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);
  const current = item.assignedStaff;
  const closed = item.stage === "completed" || item.stage === "cancelled";
  const unassigned = !current && !closed;

  // Keep the current assignee selectable even if they are no longer in the active list.
  const options =
    current && !staff.some((person) => person.id === current.id)
      ? [{ id: current.id, name: current.name, email: current.email }, ...staff]
      : staff;

  function change(userId: string) {
    const previous = item.assignedStaff;
    const next = options.find((person) => person.id === userId) ?? null;
    setError(false);
    onAssigned(item.id, next ? { id: next.id, name: next.name, email: next.email } : null);
    startTransition(async () => {
      const result = await reassignWorkItemAction({ caseId: item.id, userId: userId || null });
      if (!result.ok) {
        onAssigned(item.id, previous);
        setError(true);
        return;
      }
      onAssigned(item.id, result.assignedStaff);
    });
  }

  return (
    <div className="min-w-0" data-row-control>
      <select
        value={current?.id ?? ""}
        disabled={pending}
        aria-label={t("assignFor", { customer: item.customerName })}
        onChange={(event) => change(event.target.value)}
        className={cn(
          "h-9 w-full max-w-[11rem] cursor-pointer truncate rounded-lg border px-2 text-sm outline-none ring-siam-blue focus:ring-2 disabled:opacity-60",
          unassigned
            ? "border-amber-300 bg-amber-50 font-semibold text-amber-900 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-200"
            : "border-transparent bg-transparent text-siam-ink hover:border-[#DCE6F5] hover:bg-white",
          compact && "h-10 max-w-none"
        )}
      >
        <option value="">{t("unassigned")}</option>
        {options.map((person) => (
          <option key={person.id} value={person.id}>
            {person.role === "freelancer"
              ? t("freelancer", { name: person.name || person.email })
              : person.name || person.email}
          </option>
        ))}
      </select>
      {pending ? (
        <p className="mt-0.5 text-xs text-siam-ink-muted" aria-live="polite">
          {t("assignSaving")}
        </p>
      ) : error ? (
        <p className="mt-0.5 text-xs text-red-700" role="alert">
          {t("assignError")}
        </p>
      ) : null}
    </div>
  );
});
