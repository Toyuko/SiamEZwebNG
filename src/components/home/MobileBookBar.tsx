"use client";

import { Link } from "@/i18n/navigation";
import { Calendar, MessageCircle } from "lucide-react";
import { site } from "@/config/site";
import { trackEvent } from "@/lib/analytics";

type MobileBookBarProps = {
  label: string;
  lineLabel?: string;
  /** Where "Book" goes: the services list on the homepage, the booking flow on a service page. */
  href?: string;
  /** Analytics `source` suffix, e.g. "home" → `home_mobile_bar`. */
  source?: string;
  /** Service slug, sent with the click event like the service sidebar does. */
  slug?: string;
};

/**
 * Sticky Book + LINE bar for small screens (hidden from md up). Pages that render
 * it must also render <MobileBookBarSpacer /> at the end of their content so the
 * bar never covers the last section or the footer.
 */
export function MobileBookBar({
  label,
  lineLabel = "LINE",
  href = "/services",
  source = "home",
  slug,
}: MobileBookBarProps) {
  const payload = (where: string) => (slug ? { slug, source: where } : { source: where });
  return (
    // data-mobile-book-bar: globals.css lifts the Chatwoot bubble above this bar.
    // light-only: the bar is a white surface in every theme, so keep light text tokens.
    <div
      data-mobile-book-bar
      className="light-only fixed inset-x-0 bottom-0 z-40 border-t border-siam-surface-pale bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgb(6_26_92/0.12)] backdrop-blur md:hidden">
      <div className="flex gap-2">
        <Link
          href={href}
          onClick={() => trackEvent("service_book_click", payload(`${source}_mobile_bar`))}
          className="flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-siam-md bg-siam-yellow text-sm font-bold text-siam-navy transition-colors hover:bg-siam-yellow-light"
        >
          <Calendar className="h-4 w-4 shrink-0" aria-hidden />
          <span className="truncate">{label}</span>
        </Link>
        <a
          href={site.lineUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent("line_clicked", payload(`${source}_mobile_bar`))}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-1.5 rounded-siam-md border-2 border-siam-blue px-4 text-sm font-bold text-siam-blue transition-colors hover:bg-siam-blue/10"
        >
          <MessageCircle className="h-4 w-4" aria-hidden />
          {lineLabel}
        </a>
      </div>
    </div>
  );
}

/** Reserves the bar's height at the bottom of the page on small screens. */
export function MobileBookBarSpacer() {
  return <div className="h-20 md:hidden" aria-hidden />;
}
