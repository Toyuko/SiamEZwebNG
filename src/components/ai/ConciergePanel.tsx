"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ConciergeComposer } from "@/components/ai/ConciergeComposer";
import { CONCIERGE_PANEL_ID } from "@/components/ai/ConciergeFab";
import { ConciergeMessageList } from "@/components/ai/ConciergeMessageList";
import { ConciergeQuickActions } from "@/components/ai/ConciergeQuickActions";
import { fadeInUp, motionTransition, scaleIn } from "@/components/ui/motion";
import type { ConciergeLocale, ConciergeMessage } from "@/lib/ai/types";
import { cn } from "@/lib/utils";
import { RotateCcw, Sparkles, X } from "lucide-react";

type Labels = {
  title: string;
  subtitle: string;
  offlineHint: string;
  clear: string;
  closeLabel: string;
  book: string;
  empty: string;
  placeholder: string;
  send: string;
  listening: string;
  voiceAria: string;
  voiceUnsupported: string;
  voicePermissionDenied: string;
  voiceNoSpeech: string;
  voiceError: string;
  popular: string;
  startBooking: string;
  help: string;
  findVehicles: string;
  openLink: string;
};

type Props = {
  open: boolean;
  locale: ConciergeLocale;
  messages: ConciergeMessage[];
  isStreaming: boolean;
  llmEnabled: boolean;
  /** Localized notice about the last reply (AI unavailable, rate limited, failed). */
  notice?: string | null;
  labels: Labels;
  /** Match the FAB so the panel stays above a stacked button. */
  placement?: "default" | "stacked";
  onClose: () => void;
  onSend: (message: string) => void;
  onClear: () => void;
};

export function ConciergePanel({
  open,
  locale,
  messages,
  isStreaming,
  llmEnabled,
  notice = null,
  labels,
  placement = "default",
  onClose,
  onSend,
  onClear,
}: Props) {
  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="concierge-panel"
          variants={scaleIn}
          initial="hidden"
          animate="visible"
          exit="exit"
          transition={motionTransition}
          id={CONCIERGE_PANEL_ID}
          className={cn(
            "fixed right-4 z-[60] flex h-[min(34rem,calc(100vh-11rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-siam-blue/15 bg-white shadow-2xl dark:border-white/10 dark:bg-gray-950 sm:right-6",
            placement === "stacked" ? "bottom-60" : "bottom-40"
          )}
          role="dialog"
          aria-modal="true"
          aria-label={labels.title}
        >
          <motion.header
            variants={fadeInUp}
            initial="hidden"
            animate="visible"
            transition={motionTransition}
            className="flex items-start gap-2 bg-gradient-to-br from-siam-blue to-siam-blue-dark px-3 py-3 text-white"
          >
            <div className="mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl bg-white/15">
              <Sparkles className="h-4 w-4" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold">{labels.title}</h2>
              <p className="text-[11px] text-white/80">{labels.subtitle}</p>
              {!llmEnabled ? (
                <p className="mt-0.5 text-[10px] text-siam-yellow/95">{labels.offlineHint}</p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={onClear}
              className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label={labels.clear}
              title={labels.clear}
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label={labels.closeLabel}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </motion.header>

          <ConciergeMessageList
            messages={messages}
            bookLabel={labels.book}
            emptyLabel={labels.empty}
            openLinkLabel={labels.openLink}
          />

          <p
            role="status"
            aria-live="polite"
            className={cn(
              notice
                ? "mx-3 mb-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
                : "sr-only"
            )}
          >
            {notice ?? ""}
          </p>

          <ConciergeQuickActions
            locale={locale}
            disabled={isStreaming}
            onPrompt={onSend}
            labels={{
              popular: labels.popular,
              startBooking: labels.startBooking,
              help: labels.help,
              findVehicles: labels.findVehicles,
              book: labels.book,
            }}
          />

          <ConciergeComposer
            locale={locale}
            disabled={isStreaming}
            onSend={onSend}
            labels={{
              placeholder: labels.placeholder,
              send: labels.send,
              listening: labels.listening,
              voiceAria: labels.voiceAria,
              voiceUnsupported: labels.voiceUnsupported,
              voicePermissionDenied: labels.voicePermissionDenied,
              voiceNoSpeech: labels.voiceNoSpeech,
              voiceError: labels.voiceError,
            }}
          />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
