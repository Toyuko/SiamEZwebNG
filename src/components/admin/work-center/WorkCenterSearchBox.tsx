"use client";

import { forwardRef, useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { WORK_CENTER_SEARCH_DEBOUNCE_MS } from "@/lib/admin/work-center";

/**
 * Owns the text the user is typing, so keystrokes re-render only this input and not the
 * table. Commits the trimmed value after the debounce. A changed `value` from outside
 * (back button, "Clear filters") replaces what is typed.
 */
export const WorkCenterSearchBox = forwardRef<
  HTMLInputElement,
  { value: string; onCommit: (value: string) => void }
>(function WorkCenterSearchBox({ value, onCommit }, ref) {
  const t = useTranslations("adminWorkCenter");
  const [text, setText] = useState(value);
  const [synced, setSynced] = useState(value);

  // Adopt outside changes during render (no extra effect pass).
  if (value !== synced) {
    setSynced(value);
    setText(value);
  }

  useEffect(() => {
    const next = text.trim().slice(0, 80);
    if (next === value) return;
    const handle = window.setTimeout(() => onCommit(next), WORK_CENTER_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [text, value, onCommit]);

  return (
    <label className="relative min-w-0 flex-1">
      <span className="sr-only">{t("searchLabel")}</span>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-siam-ink-muted"
        aria-hidden
      />
      <input
        ref={ref}
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onCommit(text.trim().slice(0, 80));
          if (event.key === "Escape") event.currentTarget.blur();
        }}
        placeholder={t("searchPlaceholder")}
        maxLength={80}
        className="h-11 w-full rounded-xl border border-[#DCE6F5] bg-siam-admin-bg/40 pl-10 pr-16 text-sm text-siam-ink outline-none ring-siam-blue focus:ring-2 [&::-webkit-search-cancel-button]:hidden"
      />
      {text ? (
        <button
          type="button"
          className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-siam-ink-muted hover:bg-siam-surface"
          aria-label={t("clearSearch")}
          onClick={() => {
            setText("");
            onCommit("");
          }}
        >
          <X className="h-4 w-4" />
        </button>
      ) : (
        <kbd
          className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-[#DCE6F5] px-1.5 text-[11px] font-semibold text-siam-ink-muted sm:block"
          aria-hidden
        >
          /
        </kbd>
      )}
    </label>
  );
});
