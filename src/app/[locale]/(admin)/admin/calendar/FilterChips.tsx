"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";

export type ChipOption = { value: string; label: string };

/** Closes an open popover on outside click or Escape. */
function useDismiss(open: boolean, close: () => void, root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (root.current && !root.current.contains(event.target as Node)) close();
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close, root]);
}

/**
 * Places a popover under its button with fixed positioning, so it is not cut
 * off when the chip row scrolls sideways on small screens. Kept on screen, and
 * closed when the page (not the popover itself) scrolls or resizes.
 */
function useAnchored(open: boolean, close: () => void, root: React.RefObject<HTMLElement | null>, width: number, align: "left" | "right" = "left") {
  const [style, setStyle] = useState<CSSProperties>({ position: "fixed", top: 0, left: 0, visibility: "hidden" });
  const closeRef = useRef(close);
  closeRef.current = close;
  useLayoutEffect(() => {
    if (!open || !root.current) return;
    const place = () => {
      const rect = root.current?.getBoundingClientRect();
      if (!rect) return null;
      const max = window.innerWidth - width - 8;
      const left = Math.max(8, Math.min(align === "right" ? rect.right - width : rect.left, max));
      setStyle({ position: "fixed", top: rect.bottom + 6, left, width: Math.min(width, window.innerWidth - 16) });
      return rect;
    };
    const start = place();
    // Opening can nudge the chip row (focus scrolls the chip into view): follow small moves, close on real scrolling.
    function onMove(event: Event) {
      if (event.target instanceof Node && root.current?.contains(event.target)) return;
      const now = root.current?.getBoundingClientRect();
      if (event.type === "scroll" && start && now && Math.abs(now.left - start.left) < 48 && Math.abs(now.top - start.top) < 24) {
        place();
        return;
      }
      closeRef.current();
    }
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open, root, width, align]);
  return style;
}

/**
 * A filter chip: shows "Label: value", highlights when set, and opens a list.
 * `multi` keeps the list open and toggles values.
 */
export function FilterChip({
  label,
  options,
  selected,
  allLabel,
  multi = false,
  onSelect,
  onClear,
}: {
  label: string;
  options: ChipOption[];
  selected: string[];
  allLabel: string;
  multi?: boolean;
  onSelect: (value: string) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement | null>(null);
  const listId = useId();
  useDismiss(open, () => setOpen(false), root);
  const popover = useAnchored(open, () => setOpen(false), root, 256);
  const active = selected.length > 0;
  const valueLabel = !active
    ? allLabel
    : selected.length === 1
      ? options.find((option) => option.value === selected[0])?.label ?? selected[0]
      : `${selected.length} selected`;
  const searchable = options.length > 12;
  const shown = query.trim()
    ? options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()))
    : options;

  return (
    // min-w-0 lets chips shrink (values truncate) so the stat pills never get pushed off the row.
    <div ref={root} className="relative min-w-0 max-w-[14rem] shrink-0 lg:shrink">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        className={`inline-flex h-11 max-w-full items-center gap-1 whitespace-nowrap rounded-full border px-3 text-sm lg:h-9 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-siam-blue focus-visible:ring-offset-1 ${
          active
            ? "border-siam-blue bg-blue-50 font-semibold text-siam-blue"
            : "border-gray-300 bg-white text-gray-800 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
        }`}
        onClick={() => setOpen((value) => !value)}
      >
        <span className={`shrink-0 ${active ? "" : "text-gray-600 dark:text-gray-300"}`}>{label}:</span>
        <span className="truncate">{valueLabel}</span>
        <ChevronDown className="h-4 w-4 shrink-0" aria-hidden />
      </button>
      {open && (
        <div style={popover} className="z-50 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg dark:border-gray-700 dark:bg-gray-900">
          {searchable && (
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Find ${label.toLowerCase()}…`}
              aria-label={`Find ${label.toLowerCase()}`}
              className="mb-1 h-9 w-full rounded-lg border border-gray-300 px-2 text-sm dark:border-gray-600 dark:bg-gray-950"
            />
          )}
          <ul id={listId} role="listbox" aria-label={label} aria-multiselectable={multi || undefined} className="max-h-72 overflow-y-auto">
            <li>
              <button
                type="button"
                role="option"
                aria-selected={!active}
                className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-800"
                onClick={() => {
                  onClear();
                  setOpen(false);
                }}
              >
                <Check className={`h-4 w-4 ${active ? "invisible" : ""}`} aria-hidden />
                {allLabel}
              </button>
            </li>
            {shown.map((option) => {
              const isOn = selected.includes(option.value);
              return (
                <li key={option.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={isOn}
                    className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-800"
                    onClick={() => {
                      onSelect(option.value);
                      if (!multi) setOpen(false);
                    }}
                  >
                    <Check className={`h-4 w-4 shrink-0 ${isOn ? "" : "invisible"}`} aria-hidden />
                    <span className="truncate">{option.label}</span>
                  </button>
                </li>
              );
            })}
            {shown.length === 0 && <li className="px-2 py-2 text-sm text-gray-600">No matches</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/** A small button that opens arbitrary content (used for the legend). */
export function PopoverButton({
  label,
  icon,
  children,
  align = "right",
}: {
  label: string;
  icon?: ReactNode;
  children: ReactNode;
  align?: "left" | "right";
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  useDismiss(open, () => setOpen(false), root);
  const popover = useAnchored(open, () => setOpen(false), root, 288, align);
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label={icon ? label : undefined}
        title={icon ? label : undefined}
        className={`inline-flex h-11 items-center justify-center gap-1 rounded-full text-sm font-medium text-gray-700 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-siam-blue lg:h-9 dark:text-gray-200 dark:hover:bg-gray-800 ${icon ? "w-11 lg:w-9" : "px-3"}`}
        onClick={() => setOpen((value) => !value)}
      >
        {icon ?? (
          <>
            {label}
            <ChevronDown className="h-4 w-4" aria-hidden />
          </>
        )}
      </button>
      {open && (
        <div style={popover} className="z-50 rounded-xl border border-gray-200 bg-white p-3 shadow-lg dark:border-gray-700 dark:bg-gray-900" role="dialog" aria-label={label}>
          {children}
        </div>
      )}
    </div>
  );
}

/** "+ New ▾" menu. */
export function NewMenu({ items }: { items: Array<{ label: string; hint?: string; onSelect: () => void }> }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  useDismiss(open, () => setOpen(false), root);
  const itemClass = "flex w-full flex-col rounded-lg px-3 py-2 text-left hover:bg-gray-100 focus-visible:bg-gray-100 focus-visible:outline-none dark:hover:bg-gray-800";
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex h-10 items-center gap-1 rounded-lg bg-siam-yellow px-3 text-sm font-bold text-siam-navy hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-siam-blue focus-visible:ring-offset-1"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden>+</span> New
        <ChevronDown className="h-4 w-4" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-11 z-30 w-56 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg dark:border-gray-700 dark:bg-gray-900">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={itemClass}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              <span className="text-sm font-semibold">{item.label}</span>
              {item.hint && <span className="text-xs text-gray-600 dark:text-gray-300">{item.hint}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
