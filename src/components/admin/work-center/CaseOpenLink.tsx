"use client";

import type { ReactNode } from "react";
import { Link, useRouter } from "@/i18n/navigation";

const warmedAt = new Map<string, number>();

/** Warm the server case-shell cache and the Next.js route without prefetching every row. */
export function prefetchCaseShell(id: string) {
  if (!id) return;
  const at = warmedAt.get(id);
  if (at && Date.now() - at < 15_000) return;
  warmedAt.set(id, Date.now());
  void fetch(`/api/admin/work-center/${encodeURIComponent(id)}/shell`, {
    cache: "no-store",
  }).catch(() => {
    warmedAt.delete(id);
  });
}

export function warmAdminHref(href: string, prefetch: (href: string) => void) {
  prefetch(href);
  const match = href.match(/\/admin\/work-center\/([^/?#]+)/);
  const id = match?.[1];
  if (id && id !== "new") prefetchCaseShell(id);
}

export function CaseOpenLink({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const href = `/admin/work-center/${id}`;
  const warm = () => warmAdminHref(href, (path) => router.prefetch(path));
  return (
    <Link href={href} prefetch={false} className={className} onMouseEnter={warm} onFocus={warm}>
      {children}
    </Link>
  );
}
