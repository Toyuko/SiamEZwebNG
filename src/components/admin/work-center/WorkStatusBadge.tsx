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

/** Payment chip plus the amount still due (never shown on cancelled work). */
export function PaymentBadge({
  state,
  dueSatang,
  className,
}: {
  state: PaymentDisplay;
  dueSatang: number;
  className?: string;
}) {
  const t = useTranslations("adminWorkCenter");
  return (
    <span className={cn("inline-flex flex-col items-start gap-0.5", className)}>
      <span
        className={cn(
          "inline-flex whitespace-nowrap rounded-lg px-2 py-0.5 text-xs font-semibold",
          PAYMENT_TONE_CLASS[state]
        )}
      >
        {t(`pay.${state}`)}
      </span>
      {dueSatang > 0 ? (
        <span className="whitespace-nowrap text-xs font-semibold text-red-700 dark:text-red-300">
          {t("due", { amount: formatThb(dueSatang) })}
        </span>
      ) : null}
    </span>
  );
}
