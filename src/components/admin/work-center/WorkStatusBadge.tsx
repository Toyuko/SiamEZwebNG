"use client";

import { useLocale, useTranslations } from "next-intl";
import type { CaseStatus } from "@prisma/client";
import { CASE_STATUS_LABELS } from "@/lib/domain/case-status";
import {
  PAYMENT_TONE_CLASS,
  WORK_STAGE_TONE,
  WORK_STATUS_TONE_CLASS,
  type PaymentDisplay,
  type WorkStage,
} from "@/lib/admin/work-center";
import { formatThb } from "@/lib/jobs/intake";
import { cn } from "@/lib/utils";

/** Workflow stage chip. The raw case status is kept in the tooltip for staff who need it. */
export function WorkStatusBadge({
  stage,
  status,
  className,
}: {
  stage: WorkStage;
  status: CaseStatus;
  className?: string;
}) {
  const t = useTranslations("adminWorkCenter");
  const locale = useLocale() === "th" ? "th" : "en";
  const raw = CASE_STATUS_LABELS[status]?.[locale] ?? status;
  return (
    <span
      title={t("caseStatus", { status: raw })}
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-lg px-2 py-0.5 text-xs font-semibold",
        WORK_STATUS_TONE_CLASS[WORK_STAGE_TONE[stage]],
        className
      )}
    >
      {t(`stage.${stage}`)}
    </span>
  );
}

/**
 * Payment chip plus the money breakdown: total, deposit, paid, remaining and anything
 * the customer has submitted that staff still need to check. Cancelled / refunded work
 * never shows money owed (dueSatang is already 0 there).
 */
export function PaymentBadge({
  state,
  totalSatang,
  paidSatang,
  dueSatang,
  depositSatang,
  depositState,
  pendingSatang,
  className,
}: {
  state: PaymentDisplay;
  totalSatang: number;
  paidSatang: number;
  dueSatang: number;
  depositSatang: number | null;
  depositState: "none" | "due" | "paid";
  pendingSatang: number;
  className?: string;
}) {
  const t = useTranslations("adminWorkCenter");
  const showBreakdown = totalSatang > 0 && state !== "void";
  return (
    <span className={cn("inline-flex flex-col items-start gap-0.5 text-xs", className)}>
      <span
        className={cn(
          "inline-flex whitespace-nowrap rounded-lg px-2 py-0.5 font-semibold",
          PAYMENT_TONE_CLASS[state]
        )}
      >
        {t(`pay.${state}`)}
      </span>
      {showBreakdown ? (
        <span className="whitespace-nowrap text-siam-ink-muted">
          {t("amountTotal", { amount: formatThb(totalSatang) })}
        </span>
      ) : null}
      {depositState !== "none" && depositSatang ? (
        <span
          className={cn(
            "whitespace-nowrap font-medium",
            depositState === "due" ? "text-amber-700" : "text-emerald-700"
          )}
        >
          {t(depositState === "due" ? "depositDue" : "depositPaid", {
            amount: formatThb(depositSatang),
          })}
        </span>
      ) : null}
      {showBreakdown && paidSatang > 0 && dueSatang > 0 ? (
        <span className="whitespace-nowrap text-emerald-700">
          {t("amountPaid", { amount: formatThb(paidSatang) })}
        </span>
      ) : null}
      {dueSatang > 0 ? (
        <span className="whitespace-nowrap font-semibold text-red-700">
          {t("due", { amount: formatThb(dueSatang) })}
        </span>
      ) : null}
      {pendingSatang > 0 && state !== "void" ? (
        <span className="whitespace-nowrap font-medium text-sky-700">
          {t("pendingCheck", { amount: formatThb(pendingSatang) })}
        </span>
      ) : null}
    </span>
  );
}
