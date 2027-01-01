/**
 * Ask SiamEZ — never claim personal history the customer doesn't have.
 *
 * Recommendation-graph reasons can be written as if the customer viewed something
 * ("You viewed a motorcycle — …"). The same edges also fire from words in the chat
 * message, so for guests and anyone without a real viewed listing that claim is
 * invented. Here we swap such reasons for the service's neutral catalog summary.
 * The shared recommendation engine and admin-edited edges are left untouched.
 */

import { getServiceBySlug } from "@/lib/ai/recommend";
import type { ConciergeLocale } from "@/lib/ai/types";
import type { RecommendationSuggestion } from "@/lib/recommendations";

const VIEW_CLAIM_RE =
  /\byou(?:'ve| have)? (?:viewed|looked at|browsed|saved|were looking at)\b|\bbased on (?:your|what you) (?:view|brows)|คุณกำลังดู|คุณเคยดู|คุณดู|คุณบันทึก/i;

export function claimsViewHistory(reason: string | undefined): boolean {
  return Boolean(reason && VIEW_CLAIM_RE.test(reason));
}

export function groundSuggestionReasons(
  suggestions: RecommendationSuggestion[],
  locale: ConciergeLocale,
  hasViewedListings: boolean
): RecommendationSuggestion[] {
  if (hasViewedListings) return suggestions;
  return suggestions.map((s) => {
    if (!claimsViewHistory(s.reason)) return s;
    const neutral =
      s.kind === "service" ? getServiceBySlug(s.id, locale)?.shortDescription : undefined;
    return { ...s, reason: neutral ?? "" };
  });
}
