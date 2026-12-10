"use client";

import { trackEvent, type AnalyticsEventName } from "@/lib/analytics";

type TrackedContactLinkProps = {
  href: string;
  event: AnalyticsEventName;
  source: string;
  className?: string;
  target?: string;
  rel?: string;
  children: React.ReactNode;
  ariaLabel?: string;
  /** Send `href` in the event payload (default). Off keeps legacy `{ source }`-only events. */
  includeHref?: boolean;
};

export function TrackedContactLink({
  href,
  event,
  source,
  className,
  target,
  rel,
  children,
  ariaLabel,
  includeHref = true,
}: TrackedContactLinkProps) {
  return (
    <a
      href={href}
      className={className}
      target={target}
      rel={rel}
      aria-label={ariaLabel}
      onClick={() => trackEvent(event, includeHref ? { source, href } : { source })}
    >
      {children}
    </a>
  );
}
