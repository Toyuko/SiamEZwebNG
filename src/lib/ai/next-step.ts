/**
 * Ask SiamEZ — every booking-intent reply must end with a working next step:
 * a Book chip for the matched service, or a human handoff when nothing matched.
 * Applied last, to both the LLM and the catalog (rule) paths.
 */

import { buildHandoffSummary, isHandoffLink } from "@/lib/ai/handoff";
import { escalateHumanTool, escalationDeepLinks } from "@/lib/ai/tools/escalate-human";
import type { ConciergeLocale, ConciergeReply } from "@/lib/ai/types";

export const BOOKING_INTENT_RE =
  /\b(book|booking|reserve|schedule|appointment|sign me up|get started|start (?:my|the|a)? ?(?:application|process|booking))\b|อยากจอง|จอง|นัดหมาย|นัด|เริ่มดำเนินการ|สมัคร/i;

const NO_MATCH_COPY = {
  en: "I couldn't tell which service you'd like to book. Message our team on WhatsApp or LINE and they'll set it up with you.",
  th: "ยังไม่แน่ใจว่าคุณต้องการจองบริการใด ทักทีมงานทาง WhatsApp หรือ LINE แล้วเราจะช่วยจองให้ค่ะ",
} as const;

/** Questions about an existing booking (handled by the status flow, not here). */
export const BOOKING_STATUS_RE =
  /\bstatus\b|\btrack(?:ing)?\b|approved|any update|\bSE-\d{4}-\d+|has my|where is my|ถึงไหน|สถานะ|อัปเดต|อนุมัติ(?:แล้ว)?หรือยัง/i;

export function hasBookingIntent(message: string): boolean {
  return BOOKING_INTENT_RE.test(message) && !BOOKING_STATUS_RE.test(message);
}

export function hasHandoffLink(reply: ConciergeReply): boolean {
  return (reply.deepLinks ?? []).some(isHandoffLink);
}

/**
 * Guarantee a next step for booking intent. `matchedService` is true only when the
 * reply's first recommendation is a service this message was actually about
 * (not a generic popular list).
 */
export function ensureBookingNextStep(
  reply: ConciergeReply,
  message: string,
  locale: ConciergeLocale,
  matchedService: boolean
): ConciergeReply {
  if (!hasBookingIntent(message)) return reply;
  if (matchedService && reply.recommendations.length > 0) return reply;
  if (hasHandoffLink(reply)) return reply;

  const escalation = escalateHumanTool({
    context: buildHandoffSummary({ message, reason: null }),
    locale,
  });
  return {
    ...reply,
    content: `${reply.content.trim()}\n\n${NO_MATCH_COPY[locale]}`.trim(),
    deepLinks: [...escalationDeepLinks(escalation), ...(reply.deepLinks ?? [])],
  };
}
