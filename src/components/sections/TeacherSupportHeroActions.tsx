"use client";

import { Calendar, MessageCircle } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { site } from "@/config/site";
import { trackEvent } from "@/lib/analytics";

const SLUG = "teacher-support";

export function TeacherSupportHeroActions({
  bookLabel,
  lineLabel,
}: {
  bookLabel: string;
  lineLabel: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Link
        href={`/book/${SLUG}`}
        onClick={() => trackEvent("service_book_click", { slug: SLUG, source: "service_hero" })}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-siam-md bg-siam-yellow px-6 text-sm font-bold text-siam-navy transition-colors hover:bg-siam-yellow-light"
      >
        <Calendar className="h-4 w-4" aria-hidden />
        {bookLabel}
      </Link>
      <a
        href={site.lineUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent("line_clicked", { slug: SLUG, source: "service_hero" })}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-siam-md bg-white px-6 text-sm font-bold text-siam-blue transition-colors hover:bg-siam-surface"
      >
        <MessageCircle className="h-4 w-4" aria-hidden />
        {lineLabel}
      </a>
    </div>
  );
}
