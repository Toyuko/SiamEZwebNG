"use client";

import Image from "next/image";
import { HelpCircle, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { site } from "@/config/site";

interface BookingHeaderProps {
  serviceSlug: string;
  serviceName: string;
  /** Warn before leaving when the form has unsaved answers */
  dirty?: boolean;
}

export function BookingHeader({ serviceSlug, serviceName, dirty }: BookingHeaderProps) {
  const t = useTranslations("booking");
  const exitHref = `/services/${serviceSlug}`;

  const handleExit = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!dirty) return;
    const ok = window.confirm(t("leaveConfirm"));
    if (!ok) e.preventDefault();
  };

  return (
    <header className="sticky top-0 z-30 border-b border-siam-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <Image
            src="/images/brand/logo-circle-128.webp"
            alt=""
            width={36}
            height={36}
            className="h-9 w-9 shrink-0"
            priority
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-siam-navy sm:text-base">
              {site.name}
            </p>
            <p className="truncate text-[11px] text-siam-ink-subtle sm:text-xs">
              {t("headerLabel", { service: serviceName })}
            </p>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <a
            href={`mailto:${site.email}`}
            aria-label={t("helpLabel")}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium text-siam-ink-subtle transition-colors hover:bg-siam-surface hover:text-siam-blue sm:px-3 sm:text-sm"
          >
            <HelpCircle className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">{t("help")}</span>
          </a>
          <Link
            href={exitHref}
            onClick={handleExit}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-semibold text-siam-ink transition-colors hover:bg-siam-surface sm:px-3 sm:text-sm"
          >
            <X className="h-4 w-4" aria-hidden />
            <span>{t("exit")}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
