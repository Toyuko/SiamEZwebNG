/**
 * Concierge reply engine (server-only module — deliberately NOT "use server").
 *
 * Callers:
 *  - `requestConciergeReply` server action (web chat) — adds validation + rate limit
 *  - `POST /api/v1/concierge/chat` (mobile) — has its own rate limit
 *
 * Keeping the engine out of the "use server" file means browsers cannot invoke it
 * directly and skip the rate limit / input validation in the action wrapper.
 *
 * Failure policy: when the LLM is configured but fails (bad key, wrong model id,
 * timeout, provider outage) we log the real cause server-side and still answer with
 * the deterministic catalog reply, flagged `notice: "llm_unavailable"` so the UI can
 * tell the customer (in EN/TH) that AI replies are temporarily unavailable.
 */

import { z } from "zod";
import {
  getConciergeLlmApiKey,
  getConciergeLlmEndpoint,
  getConciergeModel,
  isConciergeLlmConfigured,
} from "@/lib/ai/config";
import { adaptConciergeReply } from "@/lib/ai/adapt-reply";
import { detectConciergeIntent } from "@/lib/ai/intents";
import {
  formatJourneySummary,
  isConciergeJourneyContext,
  updateJourneyContext,
  type ConciergeJourneyContext,
  type JourneyGoalHint,
} from "@/lib/ai/journey-context";
import { applyConciergeOrchestration } from "@/lib/ai/orchestrate";
import { buildRuleBasedReply } from "@/lib/ai/rule-replies";
import {
  buildConciergeSystemPrompt,
  extractReplyTags,
  sanitizeConciergeContent,
} from "@/lib/ai/sanitize-reply";
import {
  getSearchableCatalog,
  getServiceBySlug,
  matchCatalogServices,
} from "@/lib/ai/recommend";
import { bookingPathForSlug } from "@/lib/ai/tools/search-services";
import { matchServiceIntents } from "@/lib/ai/service-intents";
import {
  detectFactsFocus,
  formatServiceFactsForPrompt,
  getServiceFacts,
} from "@/lib/ai/service-knowledge";
import { ensureBookingNextStep } from "@/lib/ai/next-step";
import {
  bookingStatusUnavailableReply,
  buildBookingStatusReply,
  isBookingStatusQuestion,
} from "@/lib/ai/booking-status";
import { getCasesByUserId } from "@/data-access/case";
import { groundSuggestionReasons } from "@/lib/ai/ground-reasons";
import { buildSafetyReply } from "@/lib/ai/safety-replies";
import {
  appendHandoffOffer,
  dedupeDeepLinks,
  detectHandoffReason,
  isFullEscalation,
} from "@/lib/ai/handoff";
import { openListingTool } from "@/lib/ai/tools/open-link";
import { recommendTool } from "@/lib/ai/tools/recommend";
import { searchUnifiedTool } from "@/lib/ai/tools/search-unified";
import type {
  ConciergeDeepLink,
  ConciergeLocale,
  ConciergeMessage,
  ConciergeReply,
} from "@/lib/ai/types";
import { getSession } from "@/lib/auth";
import { trackPlatformEvent } from "@/lib/analytics/track";
import { getConciergeSettings } from "@/lib/concierge-settings";
import {
  loadRecommendationContext,
  loadRecommendationEdges,
  type RecommendationSuggestion,
} from "@/lib/recommendations";
import { buildUserOwner } from "@/lib/marketplace-engagement";
import {
  buildStoredQuotePaymentReply,
  isQuotePaymentQuestion,
} from "@/lib/ai/quote-payment-reply";

/** Abort the provider call after this long; the customer gets a catalog reply instead. */
export const CONCIERGE_LLM_TIMEOUT_MS = 20_000;
export const CONCIERGE_MAX_MESSAGE_CHARS = 2_000;
const MAX_HISTORY_ITEMS = 24;
const MAX_HISTORY_CHARS = 4_000;
/** Messages sent to the model (system prompt + this many turns). */
const LLM_HISTORY_TURNS = 12;

// ---------------------------------------------------------------------------
// Input validation (boundary for both the server action and the API route)
// ---------------------------------------------------------------------------

const historyItemSchema = z.object({
  role: z.string(),
  content: z.string(),
});

const requestSchema = z.object({
  message: z.string().trim().min(1).max(CONCIERGE_MAX_MESSAGE_CHARS),
  locale: z.unknown().optional(),
  history: z.array(z.unknown()).optional(),
  journey: z.unknown().optional(),
});

export type ConciergeReplyRequest = {
  locale: ConciergeLocale;
  userMessage: string;
  /** Prior turns only (user/assistant), bounded; the current message is appended here. */
  messages: Pick<ConciergeMessage, "role" | "content">[];
  journey: ConciergeJourneyContext | null;
};

/**
 * Validate an untrusted chat request. Oversized history is trimmed (not rejected)
 * so long-lived browser sessions keep working; an empty or oversized message is rejected.
 */
export function parseConciergeRequest(raw: unknown): ConciergeReplyRequest | null {
  const parsed = requestSchema.safeParse(raw);
  if (!parsed.success) return null;
  const { message, locale, history, journey } = parsed.data;

  const priorTurns: Pick<ConciergeMessage, "role" | "content">[] = [];
  for (const item of (history ?? []).slice(-MAX_HISTORY_ITEMS)) {
    const row = historyItemSchema.safeParse(item);
    if (!row.success) continue;
    if (row.data.role !== "user" && row.data.role !== "assistant") continue;
    const content = row.data.content.trim().slice(0, MAX_HISTORY_CHARS);
    if (!content) continue;
    priorTurns.push({ role: row.data.role, content });
  }

  return {
    locale: locale === "th" ? "th" : "en",
    userMessage: message,
    messages: [...priorTurns, { role: "user", content: message }],
    journey: isConciergeJourneyContext(journey) ? journey : null,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const THAI_SCRIPT_RE = /[฀-๿]/;

/**
 * Reply in the language the customer typed: Thai script → Thai, even on /en pages.
 * Otherwise keep the page locale (the system prompt also asks the model to mirror
 * the customer's language, which covers English typed on /th pages).
 */
export function resolveReplyLocale(
  pageLocale: ConciergeLocale,
  userMessage: string
): ConciergeLocale {
  return THAI_SCRIPT_RE.test(userMessage) ? "th" : pageLocale;
}

type ChatCompletionResponse = {
  choices?: Array<{ message?: { content?: string | null } }>;
};

const MARKETPLACE_SEARCH_RE =
  /motorcycle|motorbike|scooter|\bbike\b|car|vehicle|honda|yamaha|toyota|condo|property|house|villa|listing|sales|มอเตอร์ไซค์|รถยนต์|คอนโด|บ้าน/i;

const SECRET_LIKE_RE = /\b(sk|pk|rk|vck)[-_][A-Za-z0-9_\-*.]{6,}/g;

/** Short, secret-free description of a provider error body for server logs. */
function describeProviderError(body: string): string {
  let detail = body;
  try {
    const json = JSON.parse(body) as { error?: { message?: unknown } | string };
    if (typeof json.error === "string") detail = json.error;
    else if (typeof json.error?.message === "string") detail = json.error.message;
  } catch {
    // Non-JSON body (HTML error page, plain text) — log a trimmed slice of it.
  }
  return detail.replace(SECRET_LIKE_RE, "[redacted]").slice(0, 300);
}

function logLlmFailure(details: Record<string, unknown>) {
  let endpointHost = "invalid-url";
  try {
    endpointHost = new URL(getConciergeLlmEndpoint()).host;
  } catch {
    // keep placeholder; misconfigured OPENAI_BASE_URL / AI_GATEWAY_URL
  }
  console.error("[concierge] LLM reply failed — serving catalog fallback", {
    endpointHost,
    model: getConciergeModel(),
    ...details,
  });
}

async function buildSearchDeepLinks(
  userMessage: string,
  locale: ConciergeLocale
): Promise<ConciergeDeepLink[]> {
  if (!MARKETPLACE_SEARCH_RE.test(userMessage)) return [];

  try {
    const result = await searchUnifiedTool({
      query: userMessage,
      locale,
      limitPerGroup: 3,
    });
    const links: ConciergeDeepLink[] = [];

    for (const hit of result.groups.vehicles) {
      const opened = openListingTool({
        listingType: "vehicle",
        listingId: hit.listingId,
        label: hit.title,
      });
      if (opened.ok) {
        links.push({ href: opened.href, label: opened.label, kind: "listing" });
      }
    }

    for (const hit of result.groups.properties) {
      const opened = openListingTool({
        listingType: "property",
        listingId: hit.listingId,
        label: hit.title,
      });
      if (opened.ok) {
        links.push({ href: opened.href, label: opened.label, kind: "listing" });
      }
    }

    return links;
  } catch (error) {
    console.warn("[concierge] listing search failed; continuing without listing links", error);
    return [];
  }
}

function historyGoalsFromContext(input: {
  locale: ConciergeLocale;
  goals?: { lifeEventKey?: string; title?: string }[];
}): JourneyGoalHint[] {
  const out: JourneyGoalHint[] = [];
  for (const g of input.goals ?? []) {
    if (g.lifeEventKey) {
      out.push({
        key: `life_event:${g.lifeEventKey}`,
        label:
          g.title ||
          (input.locale === "th" ? "เหตุการณ์ชีวิตของคุณ" : "Your life event"),
        source: "life_event",
      });
    } else if (g.title) {
      out.push({
        key: `goal:${g.title.slice(0, 48)}`,
        label: g.title,
        source: "goal",
      });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

/**
 * Server-side concierge reply. Orchestrates unified search + recommendations.
 * Platform 2.1: journey memory, goal-change detection, explained recs, history adapt.
 * Uses OpenAI / AI Gateway when configured; otherwise (or on failure) rule-based reply.
 */
export async function generateConciergeReply(
  input: ConciergeReplyRequest
): Promise<ConciergeReply> {
  const { userMessage, messages } = input;
  const locale = resolveReplyLocale(input.locale, userMessage);
  const priorJourney = input.journey;

  const session = await getSession();
  const userId = session?.user?.id;
  void trackPlatformEvent("concierge_chat", { messageLength: userMessage.length }, userId, locale);

  const conciergeSettings = await getConciergeSettings();
  if (!conciergeSettings.enabled) {
    const content =
      locale === "th"
        ? `${conciergeSettings.fallbackMessageTh}\n\n${conciergeSettings.contactHintTh}`
        : `${conciergeSettings.fallbackMessageEn}\n\n${conciergeSettings.contactHintEn}`;
    return {
      content,
      recommendations: [],
      deepLinks: [
        {
          label: locale === "th" ? "ติดต่อ SiamEZ" : "Contact SiamEZ",
          href: "/contact",
          kind: "search",
        },
      ],
      mode: "rule",
    };
  }

  const knowledgeBlock = [
    locale === "th" ? conciergeSettings.knowledgeTh : conciergeSettings.knowledgeEn,
    locale === "th" ? conciergeSettings.faqTh : conciergeSettings.faqEn,
    locale === "th" ? conciergeSettings.contactHintTh : conciergeSettings.contactHintEn,
  ]
    .filter((block) => block.trim())
    .join("\n\n");
  const fallbackMessage =
    locale === "th"
      ? conciergeSettings.fallbackMessageTh
      : conciergeSettings.fallbackMessageEn;

  let recContextListings:
    | Awaited<ReturnType<typeof loadRecommendationContext>>["listings"]
    | undefined;
  let recContextGoals:
    | Awaited<ReturnType<typeof loadRecommendationContext>>["goals"]
    | undefined;
  let recContextBookings:
    | Awaited<ReturnType<typeof loadRecommendationContext>>["bookings"]
    | undefined;
  let hasCustomerHistory = false;
  let edges: Awaited<ReturnType<typeof loadRecommendationEdges>> | undefined;

  if (userId) {
    try {
      const [ctx, loadedEdges] = await Promise.all([
        loadRecommendationContext({
          locale,
          owner: buildUserOwner(userId),
          userId,
          limit: 8,
        }),
        loadRecommendationEdges(),
      ]);
      recContextListings = ctx.listings;
      recContextGoals = ctx.goals;
      recContextBookings = ctx.bookings;
      edges = loadedEdges;
      hasCustomerHistory =
        (ctx.listings?.length ?? 0) > 0 ||
        (ctx.goals?.length ?? 0) > 0 ||
        (ctx.bookings?.length ?? 0) > 0;
    } catch (error) {
      // Degrade gracefully — rule path still works without personalisation.
      console.warn("[concierge] recommendation context failed to load", error);
    }
  }

  const { journey, goalChange } = updateJourneyContext({
    previous: priorJourney,
    userMessage,
    locale,
    historyGoals: historyGoalsFromContext({
      locale,
      goals: recContextGoals,
    }),
  });
  const journeySummary = formatJourneySummary(journey, locale);

  const searchDeepLinks = await buildSearchDeepLinks(userMessage, locale);
  const intent = detectConciergeIntent(userMessage);
  let catalogMatches = matchCatalogServices(userMessage, locale, 4);
  // Follow-ups like "how much?" / "what documents?" refer to the previous topic.
  if (catalogMatches.length === 0 && detectFactsFocus(userMessage).size > 0) {
    const previousUserTurn = messages
      .slice(0, -1)
      .reverse()
      .find((m) => m.role === "user");
    if (previousUserTurn) {
      catalogMatches = matchCatalogServices(previousUserTurn.content, locale, 4);
    }
  }

  if (isQuotePaymentQuestion(userMessage)) {
    const quoteReply = await buildStoredQuotePaymentReply({
      userId,
      locale,
    });
    if (quoteReply) {
      return adaptConciergeReply({
        reply: quoteReply,
        locale,
        journey,
        goalChange,
        suggestions: [],
        hasCustomerHistory,
      });
    }
  }

  const rec = recommendTool({
    locale,
    query: userMessage,
    limit: 6,
    context: {
      listings: recContextListings,
      bookings: recContextBookings,
      goals: recContextGoals,
      edges,
    },
  });

  // History-driven suggestions (e.g. "you booked vehicle registration → driver's
  // license") only make sense when the message is about SiamEZ at all. For off-topic
  // messages ("who won the World Cup?") we drop them instead of pushing a booking.
  const messageIsOnTopic =
    intent !== null ||
    catalogMatches.length > 0 ||
    searchDeepLinks.length > 0 ||
    MARKETPLACE_SEARCH_RE.test(userMessage);
  // Once the service is recognised from the sentence, keyword cross-sell must not
  // pull in unrelated services or journeys ("car" in a licence question → vehicle
  // registration; "condo" in a leak question → Moving to Thailand). Listings stay.
  const intentHits = matchServiceIntents(userMessage);
  const recognisedSlugs = new Set(
    intentHits.filter((h) => h.score === intentHits[0]?.score).map((h) => h.slug)
  );
  const engineSuggestions: RecommendationSuggestion[] = messageIsOnTopic
    ? groundSuggestionReasons(
        rec.suggestions,
        locale,
        (recContextListings ?? []).some((l) => l.source === "view")
      ).filter(
        (s) =>
          recognisedSlugs.size === 0 ||
          s.kind === "listing" ||
          (s.kind === "service" && recognisedSlugs.has(s.id))
      )
    : [];

  /** Set when the model tags its reply with [[handoff]]. */
  let modelRequestedHandoff = false;

  async function finalizeReply(reply: ConciergeReply): Promise<ConciergeReply> {
    let next = reply;
    if (intent) {
      next = await applyConciergeOrchestration({
        intent,
        locale,
        userMessage,
        baseReply: reply,
      });
    }
    const adapted = adaptConciergeReply({
      reply: next,
      locale,
      journey,
      goalChange,
      suggestions: engineSuggestions,
      // No "Based on your journey…" framing on off-topic questions.
      hasCustomerHistory: hasCustomerHistory && messageIsOnTopic,
    });
    // Orchestration builds fresh reply objects; keep the degraded-mode flag.
    const withNextStep = ensureBookingNextStep(
      adapted,
      userMessage,
      locale,
      catalogMatches.length > 0 &&
        adapted.recommendations.some((r) => catalogMatches.some((m) => m.slug === r.slug))
    );
    // Urgent / complex cases (or the model's own flag): answer, then offer a person.
    const handoffReason = detectHandoffReason(userMessage);
    let out = withNextStep;
    if (!isFullEscalation(handoffReason) && (handoffReason || modelRequestedHandoff)) {
      out = appendHandoffOffer(out, {
        message: userMessage,
        locale,
        reason: handoffReason ?? "model",
        serviceName: out.recommendations[0]?.name ?? null,
      });
    }
    out = { ...out, deepLinks: dedupeDeepLinks(out.deepLinks) };
    return reply.notice ? { ...out, notice: reply.notice } : out;
  }

  function ruleReply(): ConciergeReply {
    return buildRuleBasedReply(userMessage, locale, {
      searchDeepLinks,
      engineSuggestions,
      journeySummary,
      serviceMatches: catalogMatches,
    });
  }

  /** LLM configured but unusable this turn: log why, answer from the catalog. */
  function degradedReply(details: Record<string, unknown>): Promise<ConciergeReply> {
    logLlmFailure(details);
    return finalizeReply({ ...ruleReply(), notice: "llm_unavailable" });
  }

  // Booking status: read-only, the session user's own cases only (same rule as
  // /portal/cases). Guests get a sign-in link + handoff; nothing is looked up.
  if (isBookingStatusQuestion(userMessage)) {
    let statusReply: ConciergeReply | null;
    try {
      statusReply = await buildBookingStatusReply({
        message: userMessage,
        locale,
        userId,
        loadUserCases: async (id) =>
          (await getCasesByUserId(id)).map((c) => ({
            id: c.id,
            caseNumber: c.caseNumber,
            status: c.status,
            updatedAt: c.updatedAt,
            service: c.service ? { slug: c.service.slug, name: c.service.name } : null,
          })),
      });
    } catch (error) {
      // No message text or case data in the log.
      console.error("[concierge] booking status lookup failed", {
        error: error instanceof Error ? error.name : "unknown",
      });
      statusReply = bookingStatusUnavailableReply(userMessage, locale);
    }
    if (statusReply) {
      return finalizeReply(statusReply);
    }
  }

  // Guarantee demands and impersonation get fixed copy, with or without a model.
  const safetyReply = buildSafetyReply(userMessage, locale, catalogMatches);
  if (safetyReply) {
    return finalizeReply(safetyReply);
  }

  const apiKey = isConciergeLlmConfigured() ? getConciergeLlmApiKey() : null;
  if (!apiKey) {
    return finalizeReply(ruleReply());
  }

  const systemPrompt = buildConciergeSystemPrompt({
    locale,
    catalog: getSearchableCatalog(locale).map((s) => ({
      name: s.name,
      shortDescription: s.shortDescription,
      href: bookingPathForSlug(s.slug),
    })),
    // Full facts for the top matches only, to keep the prompt focused.
    serviceFacts: formatServiceFactsForPrompt(
      catalogMatches
        .slice(0, 2)
        .map((s) => getServiceFacts(s.slug, locale))
        .filter((f): f is NonNullable<typeof f> => f != null)
    ),
    allowedBookPaths: catalogMatches.map((s) => ({
      name: s.name,
      href: bookingPathForSlug(s.slug),
    })),
    knownListingPaths: searchDeepLinks.map((l) => ({
      label: l.label,
      href: l.href,
    })),
    journeySummary,
    knowledgeBlock,
    fallbackMessage,
  });

  let res: Response;
  try {
    res = await fetch(getConciergeLlmEndpoint(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: getConciergeModel(),
        temperature: 0.4,
        messages: [
          { role: "system", content: systemPrompt },
          ...messages
            .filter((m) => m.role === "user" || m.role === "assistant")
            .slice(-LLM_HISTORY_TURNS)
            .map((m) => ({ role: m.role, content: m.content })),
        ],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(CONCIERGE_LLM_TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return degradedReply({
      reason: timedOut ? "timeout" : "network_error",
      timeoutMs: timedOut ? CONCIERGE_LLM_TIMEOUT_MS : undefined,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    return degradedReply({
      reason: "http_error",
      status: res.status,
      detail: describeProviderError(body),
    });
  }

  let raw: string | undefined;
  try {
    const data = (await res.json()) as ChatCompletionResponse;
    raw = data.choices?.[0]?.message?.content?.trim();
  } catch (error) {
    return degradedReply({
      reason: "invalid_json",
      error: error instanceof Error ? error.message : String(error),
    });
  }
  if (!raw) {
    return degradedReply({ reason: "empty_completion" });
  }

  // The model names the service its answer is about, so the Book chip matches it.
  const tagged = extractReplyTags(raw);
  modelRequestedHandoff = tagged.handoff;
  const content = sanitizeConciergeContent(tagged.text);
  const chosenService =
    tagged.serviceSlug && tagged.serviceSlug !== "none"
      ? getServiceBySlug(tagged.serviceSlug, locale)
      : null;
  const reply: ConciergeReply = {
    content: content || tagged.text,
    recommendations: chosenService
      ? [chosenService, ...catalogMatches.filter((s) => s.slug !== chosenService.slug)].slice(0, 3)
      : tagged.serviceSlug === "none"
        ? []
        : catalogMatches,
    mode: "llm",
  };
  const deepLinks: ConciergeDeepLink[] = [
    ...searchDeepLinks,
    ...engineSuggestions
      .filter((s) => s.kind === "listing" || s.kind === "life_event")
      .map((s) => ({
        href: s.href,
        label: s.title,
        kind: (s.kind === "listing" ? "listing" : "life_event") as ConciergeDeepLink["kind"],
        reason: s.reason,
      })),
  ];
  // Prefer engine service chips (with reasons) over catalog-only matches
  const engineServiceRecs = reply.recommendations.map((svc) => {
    const match = engineSuggestions.find(
      (s) => s.kind === "service" && s.id === svc.slug
    );
    return match ? { ...svc, reason: match.reason, score: match.score } : svc;
  });
  for (const s of engineSuggestions) {
    if (s.kind !== "service") continue;
    if (engineServiceRecs.some((r) => r.slug === s.id)) continue;
    const catalog = getServiceBySlug(s.id, locale);
    if (catalog) {
      engineServiceRecs.push({ ...catalog, reason: s.reason, score: s.score });
    }
  }

  return finalizeReply({
    ...reply,
    recommendations: engineServiceRecs.slice(0, 5),
    deepLinks,
  });
}

/** Bilingual reply used when a client exceeds the chat rate limit. */
export function rateLimitedConciergeReply(locale: ConciergeLocale): ConciergeReply {
  return {
    content:
      locale === "th"
        ? "คุณส่งข้อความเร็วเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง"
        : "You're sending messages too quickly. Please wait a minute and try again.",
    recommendations: [],
    mode: "rule",
    notice: "rate_limited",
  };
}
