"use server";

import { headers } from "next/headers";
import { isConciergeLlmConfigured } from "@/lib/ai/config";
import { generateLocalConciergeReply } from "@/lib/ai/chat";
import {
  generateConciergeReply,
  parseConciergeRequest,
  rateLimitedConciergeReply,
} from "@/lib/ai/concierge-reply";
import type { ConciergeJourneyContext } from "@/lib/ai/journey-context";
import type {
  ConciergeLocale,
  ConciergeMessage,
  ConciergeReply,
} from "@/lib/ai/types";
import { getConciergeSettings } from "@/lib/concierge-settings";
import { checkRateLimit, clientKeyFromHeaders } from "@/lib/security/rate-limit";

export type ConciergeCapability = {
  llmEnabled: boolean;
  enabled: boolean;
};

export async function getConciergeCapability(): Promise<ConciergeCapability> {
  const settings = await getConciergeSettings();
  return {
    llmEnabled: isConciergeLlmConfigured(),
    enabled: settings.enabled,
  };
}

/** Same budget as POST /api/v1/concierge/chat. */
const CHAT_RATE_LIMIT = 30;
const CHAT_RATE_WINDOW_MS = 60_000;

/**
 * Web chat entry point (server action). Inputs come straight from the browser,
 * so they are validated and rate-limited here before the engine runs.
 * `messages` is the prior conversation; the current message is `userMessage`.
 */
export async function requestConciergeReply(input: {
  locale: ConciergeLocale;
  messages: Pick<ConciergeMessage, "role" | "content">[];
  userMessage: string;
  /** Client-persisted journey snapshot from prior turns */
  journey?: ConciergeJourneyContext | null;
}): Promise<ConciergeReply> {
  const raw: unknown = input;
  const body = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const request = parseConciergeRequest({
    message: body.userMessage,
    locale: body.locale,
    history: body.messages,
    journey: body.journey,
  });
  if (!request) {
    throw new Error("Invalid concierge request");
  }

  const rl = checkRateLimit(
    clientKeyFromHeaders(await headers(), "concierge-web"),
    CHAT_RATE_LIMIT,
    CHAT_RATE_WINDOW_MS
  );
  if (!rl.allowed) {
    return rateLimitedConciergeReply(request.locale);
  }

  return generateConciergeReply(request);
}

/** @deprecated Prefer requestConciergeReply — kept for callers expecting local-only. */
export async function requestLocalConciergeReply(input: {
  locale: ConciergeLocale;
  userMessage: string;
}): Promise<ConciergeReply> {
  return generateLocalConciergeReply(input.userMessage, input.locale);
}
