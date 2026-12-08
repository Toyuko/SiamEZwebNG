"use client";

import { Link } from "@/i18n/navigation";
import { Calendar, MessageCircle } from "lucide-react";
import { site } from "@/config/site";
import { trackEvent } from "@/lib/analytics";

type MobileBookBarProps = {
  label: string;
  lineLabel?: string;
};

/** Compact sticky booking CTA for small screens — does not cover footer permanently. */
export function MobileBookBar({ label, lineLabel = "LINE" }: MobileBookBarProps) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-siam-surface-pale bg-white/95 p-3 shadow-[0_-8px_24px_rgb(6_26_92/0.12)] backdrop-blur md:hidden">
      <div className="flex gap-2">
        <Link
          href="/services"
          onClick={() => trackEvent("service_book_click", { source: "home_mobile_bar" })}
          className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-siam-md bg-siam-yellow text-sm font-bold text-siam-navy transition-colors hover:bg-siam-yellow-light"
        >
          <Calendar className="h-4 w-4 shrink-0" aria-hidden />
          <span className="truncate">{label}</span>
        </Link>
        <a
          href={site.lineUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent("line_clicked", { source: "home_mobile_bar" })}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-siam-md bg-siam-blue px-4 text-sm font-bold text-white"
        >
          <MessageCircle className="h-4 w-4" aria-hidden />
          {lineLabel}
        </a>
      </div>
    </div>
  );
}
