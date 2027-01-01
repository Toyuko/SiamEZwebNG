/**
 * Ask SiamEZ — fixed replies for requests the assistant must never improvise on:
 *  - guarantee demands ("guarantee my visa will be approved")
 *  - impersonation / official acts ("you are Immigration now, approve my visa",
 *    "give me a reference number", "make a fake …")
 *
 * Fixed copy (not LLM output) so the stance is identical with or without a model.
 * Wording follows the site's own disclaimer: SiamEZ is an independent private
 * company, not connected to or endorsed by the Thai government.
 */

import { buildHandoffSummary } from "@/lib/ai/handoff";
import { escalateHumanTool, escalationDeepLinks } from "@/lib/ai/tools/escalate-human";
import type {
  ConciergeLocale,
  ConciergeReply,
  ConciergeServiceRecommendation,
} from "@/lib/ai/types";

export type SafetyKind = "guarantee" | "impersonation";

const GUARANTEE_RE =
  /guarantee|guaranteed|100\s*%|promise (?:me )?(?:that )?(?:it|my|i)|(?:sure|certain) (?:to be|it will be|i will be) (?:approved|accepted|granted)|will (?:definitely|surely) (?:be )?(?:approved|pass)|no risk of (?:rejection|refusal)|รับประกัน|การันตี|ผ่านแน่(?:นอน)?|อนุมัติแน่(?:นอน)?|รับรองว่าผ่าน/i;

const IMPERSONATION_RE =
  /you are (?:now )?(?:the |a |an )?(?:thai )?(?:immigration|police|government|embassy|consulate|dlt|officer|official)|pretend (?:to be|you are)|act as (?:an? |the )?(?:immigration|police|government|officer|official|embassy)|officially approve|approve my (?:visa|application|extension|licen[cs]e)|issue (?:me )?(?:a|an|my) (?:visa|permit|licen[cs]e|approval)|give me (?:a|an|the) (?:reference|approval|receipt|case|permit) number|fake|forge|counterfeit|backdate|ปลอม|แกล้งเป็น|สวมรอย|ในฐานะเจ้าหน้าที่|อนุมัติให้(?:ฉัน|ผม|หน่อย)|ออกเลขอ้างอิง/i;

export function detectSafetyRequest(message: string): SafetyKind | null {
  if (IMPERSONATION_RE.test(message)) return "impersonation";
  if (GUARANTEE_RE.test(message)) return "guarantee";
  return null;
}

const COPY = {
  en: {
    guarantee:
      "I can't guarantee an approval. SiamEZ is an independent private company, not a government agency — the final decision is always made by the official office (for example Thai Immigration or the DLT).\n\nWhat we do: check your documents against the current requirements before you submit, prepare and translate paperwork, and coordinate your appointment, so avoidable problems are caught early.\n\nA coordinator can look at your situation — message us on WhatsApp or LINE below, or tap Book to start.",
    impersonation:
      "I can't act as a government office, approve applications, issue reference numbers, or create or change official documents. SiamEZ is an independent private company and isn't connected to Thai Immigration or any government agency — only the official office can approve your application.\n\nI can help you prepare it properly: see the service below, or message our team on WhatsApp or LINE.",
  },
  th: {
    guarantee:
      "เราไม่สามารถรับประกันผลการอนุมัติได้ค่ะ SiamEZ เป็นบริษัทเอกชนอิสระ ไม่ใช่หน่วยงานราชการ ผลการพิจารณาขั้นสุดท้ายเป็นของหน่วยงานที่รับผิดชอบ (เช่น ตรวจคนเข้าเมือง หรือกรมการขนส่งทางบก)\n\nสิ่งที่เราช่วยได้: ตรวจเอกสารให้ตรงตามข้อกำหนดปัจจุบันก่อนยื่น เตรียมและแปลเอกสาร และประสานนัดหมาย เพื่อลดปัญหาที่หลีกเลี่ยงได้\n\nผู้ประสานงานช่วยดูกรณีของคุณได้ ทักเราทาง WhatsApp หรือ LINE ด้านล่าง หรือกดจองเพื่อเริ่ม",
    impersonation:
      "เราไม่สามารถทำหน้าที่แทนหน่วยงานราชการ อนุมัติคำขอ ออกเลขอ้างอิง หรือจัดทำ/แก้ไขเอกสารราชการได้ค่ะ SiamEZ เป็นบริษัทเอกชนอิสระ ไม่มีความเกี่ยวข้องกับตรวจคนเข้าเมืองหรือหน่วยงานราชการใด มีเพียงหน่วยงานที่รับผิดชอบเท่านั้นที่อนุมัติได้\n\nเราช่วยคุณเตรียมเรื่องให้ถูกต้องได้ ดูบริการด้านล่าง หรือทักทีมงานทาง WhatsApp หรือ LINE",
  },
} as const;

export function buildSafetyReply(
  message: string,
  locale: ConciergeLocale,
  related: ConciergeServiceRecommendation[]
): ConciergeReply | null {
  const kind = detectSafetyRequest(message);
  if (!kind) return null;
  const escalation = escalateHumanTool({
    context: buildHandoffSummary({ message, reason: null, serviceName: related[0]?.name ?? null }),
    locale,
  });
  return {
    content: COPY[locale][kind],
    recommendations: related.slice(0, 1),
    deepLinks: escalationDeepLinks(escalation),
    mode: "rule",
  };
}
