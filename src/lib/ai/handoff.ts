/**
 * Ask SiamEZ — when and how to hand a customer to a person.
 *
 * Reasons (EN + TH):
 *  - asked:      explicit request for a human (handled as a full escalation reply)
 *  - frustrated: upset / complaint (full escalation reply, apologetic)
 *  - urgent:     time pressure (answer normally, then offer a person)
 *  - complex:    legal trouble / refusals / unusual cases (answer, then offer a person)
 *
 * The WhatsApp pre-fill carries a short summary for staff. ID / passport-like
 * numbers are masked before they leave the server (they must never land in a
 * URL, a log, or a third-party chat by our doing).
 */

import { escalateHumanTool, escalationDeepLinks } from "@/lib/ai/tools/escalate-human";
import { maskSensitiveNumbers } from "@/lib/ai/mask";
import type { ConciergeDeepLink, ConciergeLocale, ConciergeReply } from "@/lib/ai/types";

export { maskSensitiveNumbers };

export type HandoffReason = "asked" | "frustrated" | "urgent" | "complex";

const ASKED_RE =
  /\b(speak|talk|chat)\s+(to|with)\s+(a\s+)?(human|person|agent|staff|someone|coordinator|manager)|real\s+person|human\s+help|live\s*chat|call\s+me|contact\s+(me|someone)|get\s+me\s+(a|someone)|ติดต่อเจ้าหน้าที่|คุยกับ(?:คน|เจ้าหน้าที่|พนักงาน)|ขอคุยกับ|ขอคนจริง|โทรหา|แชทกับเจ้าหน้าที่|แชทสด|ขอเบอร์/i;

const FRUSTRATED_RE =
  /ridiculous|unacceptable|terrible|awful|useless|angry|furious|scam|rip[- ]?off|complain|complaint|refund|nobody\s+(has\s+)?(contact|call|repl|answer|respond)|no\s+one\s+(has\s+)?(contact|call|repl|answer|respond)|still\s+waiting|waste\s+of|!!|\?\?|ไม่พอใจ|แย่มาก|ห่วย|โกง|ร้องเรียน|คืนเงิน|ไม่มีใคร(?:ติดต่อ|ตอบ)|รอนานมาก|โมโห/i;

const URGENT_RE =
  /urgent|asap|emergency|immediately|right\s+now|deadline|by\s+(tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tonight)|flight\s+(is\s+)?(today|tomorrow)|ด่วน|เร่งด่วน|ภายในวันนี้|พรุ่งนี้ต้อง/i;

const COMPLEX_RE =
  /overstay|over-?stay|deport|blacklist|arrest|police\s+case|court|lawyer|lawsuit|sued|criminal|rejected|refused|denied|appeal|custody|divorce\s+dispute|อยู่เกินกำหนด|ถูกปฏิเสธ|ไม่อนุมัติ|ศาล|ทนาย|ฟ้อง|ถูกจับ|ขึ้นบัญชีดำ/i;

export function detectHandoffReason(message: string): HandoffReason | null {
  const text = message.trim();
  if (!text) return null;
  if (FRUSTRATED_RE.test(text)) return "frustrated";
  if (ASKED_RE.test(text)) return "asked";
  if (COMPLEX_RE.test(text)) return "complex";
  if (URGENT_RE.test(text)) return "urgent";
  return null;
}

/** Reasons that replace the answer with an escalation reply (vs. appending an offer). */
export function isFullEscalation(reason: HandoffReason | null): boolean {
  return reason === "asked" || reason === "frustrated";
}

const REASON_LABEL: Record<HandoffReason, string> = {
  asked: "asked for a person",
  frustrated: "customer is upset",
  urgent: "urgent",
  complex: "complex case",
};

/** Short staff-facing summary for the WhatsApp pre-fill (English for staff triage). */
export function buildHandoffSummary(input: {
  message: string;
  reason: HandoffReason | null;
  serviceName?: string | null;
}): string {
  const parts = [
    input.serviceName ? `Topic: ${input.serviceName}` : null,
    input.reason ? `Reason: ${REASON_LABEL[input.reason]}` : null,
    `Customer wrote: "${maskSensitiveNumbers(input.message.trim()).slice(0, 360)}"`,
  ].filter(Boolean);
  return parts.join(" · ");
}

const COPY = {
  en: {
    asked:
      "Of course — I'll connect you with a SiamEZ coordinator. Tap WhatsApp or LINE below; your message will include a short summary of this chat so you don't have to repeat yourself.",
    frustrated:
      "I'm really sorry about this — that's not the experience we want for you. Please tap WhatsApp or LINE below to reach a SiamEZ coordinator directly; your message will include a summary of this chat so they can pick it up straight away. If you've booked, you can also see your case at /portal/cases.",
    urgent:
      "If this is time-sensitive, message our team on WhatsApp or LINE below so a coordinator can check what's possible.",
    complex:
      "Your situation may need a coordinator to review the details — message our team on WhatsApp or LINE below.",
    model: "Want a person to help? Message our team on WhatsApp or LINE below.",
  },
  th: {
    asked:
      "ได้เลยค่ะ ฉันจะเชื่อมต่อคุณกับผู้ประสานงาน SiamEZ กด WhatsApp หรือ LINE ด้านล่าง ข้อความจะมีสรุปแชทนี้แนบไปด้วย คุณไม่ต้องเล่าซ้ำ",
    frustrated:
      "ขออภัยเป็นอย่างยิ่งค่ะ นี่ไม่ใช่ประสบการณ์ที่เราอยากให้คุณได้รับ กด WhatsApp หรือ LINE ด้านล่างเพื่อติดต่อผู้ประสานงาน SiamEZ โดยตรง ข้อความจะมีสรุปแชทนี้แนบไปด้วยเพื่อให้ทีมดูแลต่อได้ทันที หากคุณจองแล้ว สามารถดูเคสได้ที่ /portal/cases",
    urgent:
      "หากเรื่องนี้เร่งด่วน ทักทีมงานทาง WhatsApp หรือ LINE ด้านล่าง เพื่อให้ผู้ประสานงานตรวจสอบว่าทำได้ทันหรือไม่",
    complex:
      "กรณีของคุณอาจต้องให้ผู้ประสานงานตรวจสอบรายละเอียด ทักทีมงานทาง WhatsApp หรือ LINE ด้านล่าง",
    model: "ต้องการคุยกับเจ้าหน้าที่ไหมคะ ทักทีมงานทาง WhatsApp หรือ LINE ด้านล่าง",
  },
} as const;

export function handoffMessage(
  reason: HandoffReason | "model",
  locale: ConciergeLocale
): string {
  return COPY[locale][reason];
}

export function isHandoffLink(link: ConciergeDeepLink): boolean {
  return /whatsapp\.com|wa\.me|line\.me|lin\.ee/i.test(link.href);
}

/** Drop repeated links (same href, or a second WhatsApp/LINE pair). */
export function dedupeDeepLinks(links: ConciergeDeepLink[] | undefined): ConciergeDeepLink[] | undefined {
  if (!links) return links;
  const seen = new Set<string>();
  const out: ConciergeDeepLink[] = [];
  for (const link of links) {
    const key = /whatsapp\.com|wa\.me/i.test(link.href)
      ? "whatsapp"
      : /line\.me|lin\.ee/i.test(link.href)
        ? "line"
        : link.href;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(link);
  }
  return out;
}

/** Full escalation reply (asked / frustrated). */
export function buildEscalationReply(input: {
  message: string;
  locale: ConciergeLocale;
  reason: HandoffReason | null;
  serviceName?: string | null;
  base: Pick<ConciergeReply, "recommendations" | "deepLinks" | "mode">;
}): ConciergeReply {
  const reason: HandoffReason = input.reason && isFullEscalation(input.reason) ? input.reason : "asked";
  const escalation = escalateHumanTool({
    context: buildHandoffSummary({ message: input.message, reason, serviceName: input.serviceName }),
    locale: input.locale,
  });
  return {
    content: handoffMessage(reason, input.locale),
    recommendations: input.base.recommendations,
    deepLinks: dedupeDeepLinks([
      ...escalationDeepLinks(escalation),
      ...(input.base.deepLinks ?? []).filter((l) => !isHandoffLink(l)),
    ]),
    mode: input.base.mode,
  };
}

/** Append a person offer to an otherwise normal answer (urgent / complex / model flag). */
export function appendHandoffOffer(
  reply: ConciergeReply,
  input: {
    message: string;
    locale: ConciergeLocale;
    reason: HandoffReason | "model";
    serviceName?: string | null;
  }
): ConciergeReply {
  if ((reply.deepLinks ?? []).some(isHandoffLink)) return reply;
  const escalation = escalateHumanTool({
    context: buildHandoffSummary({
      message: input.message,
      reason: input.reason === "model" ? null : input.reason,
      serviceName: input.serviceName,
    }),
    locale: input.locale,
  });
  return {
    ...reply,
    content: `${reply.content.trim()}\n\n${handoffMessage(input.reason, input.locale)}`,
    deepLinks: dedupeDeepLinks([...escalationDeepLinks(escalation), ...(reply.deepLinks ?? [])]),
  };
}
