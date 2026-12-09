"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

export type ToastState = { id: number; message: string; undo?: () => void };

/** Bottom toast after a move/resize, with Undo. Closes itself after 8 seconds. */
export function UndoToast({ toast, onClose }: { toast: ToastState; onClose: () => void }) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 8000);
    return () => window.clearTimeout(timer);
  }, [toast.id, onClose]);
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-xl bg-gray-900 px-4 py-2.5 text-sm text-white shadow-xl"
    >
      <span className="min-w-0 truncate">{toast.message}</span>
      {toast.undo && (
        <button
          type="button"
          className="shrink-0 rounded-md px-2 py-1 font-semibold text-amber-300 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          onClick={() => {
            toast.undo?.();
            onClose();
          }}
        >
          Undo
        </button>
      )}
      <button type="button" aria-label="Dismiss" className="shrink-0 rounded-md p-1 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white" onClick={onClose}>
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
