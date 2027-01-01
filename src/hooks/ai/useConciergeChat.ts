"use client";

import { useCallback, useRef, useState } from "react";
import { requestConciergeReply } from "@/lib/ai/actions";
import {
  createAssistantPlaceholder,
  createUserMessage,
  generateLocalConciergeReply,
} from "@/lib/ai/chat";
import type { ConciergeJourneyContext } from "@/lib/ai/journey-context";
import { mockTokenStream } from "@/lib/ai/stream";
import type {
  ConciergeLocale,
  ConciergeMessage,
  ConciergeNotice,
} from "@/lib/ai/types";
import { trackEvent } from "@/lib/analytics";

export type UseConciergeChatOptions = {
  locale: ConciergeLocale;
  messages: ConciergeMessage[];
  appendMessage: (message: ConciergeMessage) => void;
  updateMessage: (id: string, patch: Partial<ConciergeMessage>) => void;
  /** Prefer server LLM when available; still mock-streams tokens locally */
  preferLlm?: boolean;
  /** Platform 2.1 journey memory snapshot */
  journey?: ConciergeJourneyContext | null;
  onJourneyUpdate?: (journey: ConciergeJourneyContext) => void;
};

/** Customer-facing notice for the last reply; `failed` = server could not be reached. */
export type ConciergeChatNotice = ConciergeNotice | "failed";

export function useConciergeChat({
  locale,
  messages,
  appendMessage,
  updateMessage,
  preferLlm = true,
  journey = null,
  onJourneyUpdate,
}: UseConciergeChatOptions) {
  const [isStreaming, setIsStreaming] = useState(false);
  const [notice, setNotice] = useState<ConciergeChatNotice | null>(null);
  const abortRef = useRef(0);

  const sendMessage = useCallback(
    async (raw: string) => {
      const content = raw.trim();
      if (!content || isStreaming) return;

      if (!messages.some((m) => m.role === "user")) {
        trackEvent("ai_concierge_lead", { locale });
      }

      setNotice(null);
      const generation = ++abortRef.current;

      const userMsg = createUserMessage(content);
      appendMessage(userMsg);

      const assistant = createAssistantPlaceholder();
      appendMessage(assistant);
      setIsStreaming(true);

      try {
        let reply = generateLocalConciergeReply(content, locale);

        if (preferLlm) {
          try {
            // Prior turns only — the server appends `userMessage` itself.
            const history = messages
              .filter((m) => m.content.trim())
              .map((m) => ({ role: m.role, content: m.content }));
            reply = await requestConciergeReply({
              locale,
              messages: history,
              userMessage: content,
              journey,
            });
            if (reply.journey) {
              onJourneyUpdate?.(reply.journey);
            }
          } catch (e) {
            // Server unreachable / action failed: keep the local catalog reply and
            // tell the customer AI replies are unavailable for this turn.
            console.error("[concierge] reply request failed", e);
            if (generation === abortRef.current) setNotice("failed");
          }
        }

        if (generation !== abortRef.current) return;
        if (reply.notice) setNotice(reply.notice);

        let streamed = "";
        for await (const chunk of mockTokenStream(reply.content, {
          delayMs: 14,
          chunkSize: 2,
        })) {
          if (generation !== abortRef.current) return;
          streamed = chunk;
          updateMessage(assistant.id, {
            content: streamed,
            streaming: true,
            recommendations: reply.recommendations,
            deepLinks: reply.deepLinks,
            kind:
              reply.recommendations.length > 0 ||
              (reply.deepLinks?.length ?? 0) > 0
                ? "recommendations"
                : "text",
          });
        }

        updateMessage(assistant.id, {
          content: streamed || reply.content,
          streaming: false,
          recommendations: reply.recommendations,
          deepLinks: reply.deepLinks,
          kind:
            reply.recommendations.length > 0 ||
            (reply.deepLinks?.length ?? 0) > 0
              ? "recommendations"
              : "text",
        });
      } catch (e) {
        if (generation !== abortRef.current) return;
        console.error("[concierge] rendering reply failed", e);
        setNotice("failed");
        updateMessage(assistant.id, {
          content:
            locale === "th"
              ? "ขออภัย เกิดข้อผิดพลาด ลองใหม่อีกครั้ง หรือเลือกบริการยอดนิยมด้านล่าง"
              : "Sorry — something went wrong. Try again or pick a popular service below.",
          streaming: false,
        });
      } finally {
        if (generation === abortRef.current) {
          setIsStreaming(false);
        }
      }
    },
    [
      appendMessage,
      isStreaming,
      journey,
      locale,
      messages,
      onJourneyUpdate,
      preferLlm,
      updateMessage,
    ]
  );

  const cancelStream = useCallback(() => {
    abortRef.current += 1;
    setIsStreaming(false);
  }, []);

  return {
    sendMessage,
    cancelStream,
    isStreaming,
    notice,
  };
}
