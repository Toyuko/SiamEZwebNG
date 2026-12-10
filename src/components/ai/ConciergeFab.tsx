"use client";

import { cn } from "@/lib/utils";
import { MessageSquareText, X } from "lucide-react";

type Props = {
  open: boolean;
  onToggle: () => void;
  label: string;
  closeLabel: string;
  /**
   * `default` matches the bottom-right float (`bottom-6 right-6`).
   * Use `stacked` to sit above another button that shares that corner.
   */
  placement?: "default" | "stacked";
};

export const CONCIERGE_PANEL_ID = "siamez-concierge-panel";

export function ConciergeFab({
  open,
  onToggle,
  label,
  closeLabel,
  placement = "default",
}: Props) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={open ? closeLabel : label}
      aria-expanded={open}
      aria-controls={CONCIERGE_PANEL_ID}
      aria-haspopup="dialog"
      className={cn(
        "fixed z-[60] flex h-14 w-14 items-center justify-center rounded-full bg-siam-blue text-white shadow-lg transition-all hover:scale-110 hover:bg-siam-blue-light hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-siam-yellow focus-visible:ring-offset-2",
        // stacked clears Chatwoot (~64px + 20px) and other bottom-right floats
        // Below md the sticky Book/LINE bar (~76px) owns the bottom edge; sit above it.
        placement === "stacked"
          ? "bottom-44 right-4 md:bottom-28 md:right-6"
          : "bottom-24 right-4 md:bottom-6 md:right-6"
      )}
    >
      {open ? (
        <X className="h-6 w-6" aria-hidden />
      ) : (
        <MessageSquareText className="h-6 w-6" aria-hidden />
      )}
    </button>
  );
}
