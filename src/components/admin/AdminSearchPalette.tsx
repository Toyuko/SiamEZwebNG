"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { AdminSearchGroup } from "@/lib/admin/search";
import { splitHighlight } from "@/lib/admin/highlight";
import {
  ADMIN_SEARCH_DEBOUNCE_MS,
  ADMIN_SEARCH_MIN_CHARS,
  normalizeAdminSearchQuery,
} from "@/lib/admin/search-query";
import { warmAdminHref } from "@/components/admin/work-center/CaseOpenLink";

type CachedSearch = { at: number; groups: AdminSearchGroup[] };
const clientCache = new Map<string, CachedSearch>();

function Highlight({ text, query }: { text: string; query: string }) {
  const parts = splitHighlight(text, query);
  return (
    <>
      {parts.map((part, index) =>
        part.match ? (
          <mark key={index} className="rounded-sm bg-siam-yellow/80 px-0.5 text-siam-navy">
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        )
      )}
    </>
  );
}

export function AdminSearchPalette() {
  const [query, setQuery] = useState("");
  const [groups, setGroups] = useState<AdminSearchGroup[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const mobileInputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const listId = useId();
  const router = useRouter();

  const flatItems = groups.flatMap((group) => group.items);
  const trimmed = normalizeAdminSearchQuery(query);

  const close = useCallback(() => {
    setOpen(false);
    setMobileOpen(false);
  }, []);

  const goTo = useCallback(
    (href: string) => {
      close();
      setQuery("");
      setGroups([]);
      router.push(href);
    },
    [close, router]
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen(true);
        const narrow = window.matchMedia("(max-width: 767px)").matches;
        setMobileOpen(narrow);
        const desktop = inputRef.current;
        if (desktop && desktop.offsetParent !== null) desktop.focus();
        else mobileInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const timer = window.setTimeout(() => mobileInputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [mobileOpen]);

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [close]);

  useEffect(() => {
    abortRef.current?.abort();
    if (trimmed.length < ADMIN_SEARCH_MIN_CHARS) {
      setGroups([]);
      setLoading(false);
      return;
    }

    const key = trimmed.toLowerCase();
    const cached = clientCache.get(key);
    if (cached && Date.now() - cached.at < 15_000) {
      setGroups(cached.groups);
      setActiveIndex(0);
    } else {
      setGroups([]);
    }

    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const response = await fetch(`/api/admin/search?q=${encodeURIComponent(trimmed)}`, {
            signal: controller.signal,
            cache: "no-store",
          });
          if (!response.ok || requestId !== requestIdRef.current) return;
          const data = (await response.json()) as { groups?: AdminSearchGroup[] };
          const next = data.groups ?? [];
          clientCache.set(key, { at: Date.now(), groups: next });
          if (requestId !== requestIdRef.current) return;
          setGroups(next);
          setActiveIndex(0);
        } catch (error) {
          if ((error as Error).name !== "AbortError" && requestId === requestIdRef.current) {
            setGroups([]);
          }
        } finally {
          if (requestId === requestIdRef.current) setLoading(false);
        }
      })();
    }, ADMIN_SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, Math.max(flatItems.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && flatItems[activeIndex]) {
      event.preventDefault();
      goTo(flatItems[activeIndex].href);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  }

  const dropdown =
    open && trimmed.length >= ADMIN_SEARCH_MIN_CHARS ? (
      <div
        id={listId}
        role="listbox"
        className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-[min(24rem,60vh)] overflow-y-auto rounded-2xl border border-[#DCE6F5] bg-white p-1.5 shadow-card"
      >
        {loading ? (
          <div className="absolute inset-x-3 top-0 h-0.5 overflow-hidden rounded-full bg-siam-surface">
            <div className="h-full w-1/3 animate-pulse bg-siam-blue" />
          </div>
        ) : null}
        {!loading && flatItems.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-siam-ink-muted">
            No matches. Try a name, email, phone, case number, or invoice.
          </p>
        ) : null}
        {groups.map((group) => (
          <div key={group.id} className="mb-1">
            <p className="px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-siam-ink-muted">
              {group.label}
            </p>
            <ul>
              {group.items.map((item) => {
                const index = flatItems.findIndex((entry) => entry.href === item.href && entry.id === item.id);
                const active = index === activeIndex;
                return (
                  <li key={`${group.id}-${item.id}`}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => {
                        setActiveIndex(index);
                        warmAdminHref(item.href, (href) => router.prefetch(href));
                      }}
                      onClick={() => goTo(item.href)}
                      className={cn(
                        "flex w-full flex-col rounded-xl px-2.5 py-2 text-left",
                        active ? "bg-siam-blue text-white" : "hover:bg-siam-surface"
                      )}
                    >
                      <span className="text-sm font-semibold">
                        <Highlight text={item.title} query={trimmed} />
                      </span>
                      {item.subtitle ? (
                        <span className={cn("text-xs", active ? "text-white/80" : "text-siam-ink-muted")}>
                          <Highlight text={item.subtitle} query={trimmed} />
                        </span>
                      ) : null}
                      {item.detail ? (
                        <span className={cn("text-xs", active ? "text-white/75" : "text-siam-ink-muted")}>
                          {item.detail}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    ) : open && trimmed.length > 0 && trimmed.length < ADMIN_SEARCH_MIN_CHARS ? (
      <p className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-2xl border border-[#DCE6F5] bg-white px-3 py-3 text-sm text-siam-ink-muted shadow-card">
        Type at least 2 characters.
      </p>
    ) : null;

  const fieldClass =
    "h-10 w-full rounded-full border border-[#DCE6F5] bg-siam-admin-bg pl-9 pr-16 text-sm text-siam-ink outline-none ring-siam-blue placeholder:text-siam-ink-muted focus:ring-2";

  return (
    <div ref={rootRef} className="relative min-w-0 w-full max-w-xl">
      <div className="relative hidden md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-siam-ink-muted" />
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Search cases, clients, invoices…"
          className={fieldClass}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label="Search admin"
          autoComplete="off"
        />
        <span className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-siam-blue" aria-hidden /> : null}
          <kbd className="hidden rounded-md border border-[#DCE6F5] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-siam-ink-muted sm:inline">
            ⌘K
          </kbd>
        </span>
        {open && !mobileOpen ? dropdown : null}
      </div>

      <button
        type="button"
        onClick={() => {
          setMobileOpen((value) => !value);
          setOpen(true);
        }}
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE6F5] text-siam-ink md:hidden"
        aria-label="Search admin"
        aria-expanded={mobileOpen}
      >
        <Search className="h-4 w-4" />
      </button>

      {mobileOpen ? (
        <div className="fixed inset-x-3 top-16 z-50 md:hidden">
          <div className="relative rounded-2xl border border-[#DCE6F5] bg-white p-2 shadow-card">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-siam-ink-muted" />
              <input
                ref={mobileInputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setOpen(true);
                }}
                onKeyDown={onKeyDown}
                placeholder="Search cases, clients, invoices…"
                className={fieldClass}
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-label="Search admin"
                autoComplete="off"
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-siam-ink-muted"
                aria-label="Close search"
                onClick={close}
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin text-siam-blue" /> : <X className="h-4 w-4" />}
              </button>
            </div>
            <div className="relative">{dropdown}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
