/**
 * Ask SiamEZ — read-only booking status in chat.
 *
 * Same rule as the tracking portal (/portal/cases): a customer only ever sees
 * cases linked to their signed-in account. The lookup is keyed by the session
 * user id; a case number typed into chat is only used to pick among that user's
 * own cases and is never queried on its own. Guests get a sign-in link and a
 * human handoff — nothing is revealed (not even whether a number exists).
 */

import type { CaseStatus } from "@prisma/client";
import { getServiceBySlug } from "@/lib/ai/recommend";
import { buildHandoffSummary } from "@/lib/ai/handoff";
import { escalateHumanTool, escalationDeepLinks } from "@/lib/ai/tools/escalate-human";
import type { ConciergeDeepLink, ConciergeLocale, ConciergeReply } from "@/lib/ai/types";
import { CASE_STATUS_LABELS } from "@/lib/domain/case-status";

/** Minimal case shape the chat needs (no form data, notes, contact details). */
export type StatusCase = {
  id: string;
  caseNumber: string;
  status: CaseStatus;
  updatedAt: Date;
  service: { slug: string; name: string } | null;
};

export type LoadUserCases = (userId: string) => Promise<StatusCase[]>;

const STATUS_QUESTION_RE =
  /\b(?:status|track(?:ing)?|progress|update)\b.*\b(?:booking|case|order|application|request)\b|\b(?:booking|case|order|application|request)\b.*\b(?:status|progress|update)\b|\bSE-\d{4}-\d+\b|(?:has|is) my .{0,60}\b(?:approved|ready|done|processed|finished|been (?:approved|submitted))\b|any (?:news|update)|where is my|สถานะ(?:การจอง|เคส|งาน)?|ถึงไหนแล้ว|คืบหน้า|อนุมัติ(?:แล้ว)?หรือยัง|เสร็จหรือยัง/i;

const CASE_NUMBER_RE = /\bSE-\d{4}-\d+\b/i;

const OPEN_STATUSES: ReadonlySet<CaseStatus> = new Set<CaseStatus>([
  "new",
  "under_review",
  "quoted",
  "custom_quote_required",
  "awaiting_payment",
  "awaiting_initial_payment",
  "initial_payment_paid",
  "paid",
  "in_progress",
  "milestone_due",
  "pending_docs",
  "confirmed",
  "refund_pending",
]);

export function isBookingStatusQuestion(message: string): boolean {
  return STATUS_QUESTION_RE.test(message);
}

const COPY = {
  en: {
    guest:
      "I can't look up bookings in this chat unless you're signed in — that keeps your details private. Sign in at /portal/cases to see the live status of every booking on your account, or message our team on WhatsApp or LINE with your booking number and they'll check it for you.",
    none: "I can't find any bookings on your account yet. If you booked as a guest with a different email, message our team on WhatsApp or LINE and they'll link it for you.",
    notFound: (n: string) =>
      `I can't find ${n} on your account. If it was booked with a different email, message our team on WhatsApp or LINE and they'll check it for you.`,
    intro: "Here's what I can see on your account:",
    line: (c: StatusCase, service: string, status: string, date: string) =>
      `• ${c.caseNumber} — ${service}: ${status} (updated ${date})`,
    pendingDocs: "We're waiting on documents from you — you can upload them from the case page.",
    payment: "A payment is due — you can pay from the case page.",
    approval:
      "Government approvals are decided by the official office, so I can't confirm an outcome here; your coordinator will update the case as soon as there's news.",
    more: "Full details and messages are at /portal/cases.",
    portal: "My bookings",
    unknownService: "Service",
  },
  th: {
    guest:
      "ขออภัยค่ะ แชทนี้ตรวจสอบการจองได้เฉพาะเมื่อคุณเข้าสู่ระบบ เพื่อความเป็นส่วนตัวของข้อมูล เข้าสู่ระบบที่ /portal/cases เพื่อดูสถานะการจองทั้งหมดในบัญชีของคุณ หรือทักทีมงานทาง WhatsApp หรือ LINE พร้อมหมายเลขการจอง ทีมงานจะตรวจสอบให้",
    none: "ยังไม่พบการจองในบัญชีของคุณ หากคุณจองแบบไม่เข้าสู่ระบบด้วยอีเมลอื่น ทักทีมงานทาง WhatsApp หรือ LINE เพื่อเชื่อมการจองให้",
    notFound: (n: string) =>
      `ไม่พบ ${n} ในบัญชีของคุณ หากจองด้วยอีเมลอื่น ทักทีมงานทาง WhatsApp หรือ LINE แล้วทีมงานจะตรวจสอบให้`,
    intro: "การจองในบัญชีของคุณ:",
    line: (c: StatusCase, service: string, status: string, date: string) =>
      `• ${c.caseNumber} — ${service}: ${status} (อัปเดต ${date})`,
    pendingDocs: "เรากำลังรอเอกสารจากคุณ อัปโหลดได้ที่หน้าเคส",
    payment: "มียอดที่ต้องชำระ ชำระได้ที่หน้าเคส",
    approval:
      "ผลการอนุมัติขึ้นอยู่กับหน่วยงานราชการ จึงยืนยันผลในแชทนี้ไม่ได้ ผู้ประสานงานจะอัปเดตเคสทันทีที่มีความคืบหน้า",
    more: "ดูรายละเอียดและข้อความทั้งหมดได้ที่ /portal/cases",
    portal: "การจองของฉัน",
    unknownService: "บริการ",
  },
} as const;

function formatDate(d: Date, locale: ConciergeLocale): string {
  return new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Bangkok",
  }).format(d);
}

function handoffLinks(message: string, locale: ConciergeLocale): ConciergeDeepLink[] {
  return escalationDeepLinks(
    escalateHumanTool({
      context: buildHandoffSummary({ message, reason: null, serviceName: "Booking status" }),
      locale,
    })
  );
}

/**
 * Status reply for this turn, or null when the message isn't a status question.
 * `userId` must come from the server session — never from the request body.
 */
export async function buildBookingStatusReply(input: {
  message: string;
  locale: ConciergeLocale;
  userId: string | null | undefined;
  loadUserCases: LoadUserCases;
}): Promise<ConciergeReply | null> {
  const { message, locale, userId } = input;
  if (!isBookingStatusQuestion(message)) return null;
  const copy = COPY[locale];
  const portalLink: ConciergeDeepLink = { href: "/portal/cases", label: copy.portal, kind: "search" };

  if (!userId) {
    return {
      content: copy.guest,
      recommendations: [],
      deepLinks: [portalLink, ...handoffLinks(message, locale)],
      mode: "rule",
    };
  }

  const cases = await input.loadUserCases(userId);
  const askedNumber = message.match(CASE_NUMBER_RE)?.[0]?.toUpperCase() ?? null;

  let shown: StatusCase[];
  if (askedNumber) {
    shown = cases.filter((c) => c.caseNumber.toUpperCase() === askedNumber);
    if (shown.length === 0) {
      return {
        content: copy.notFound(askedNumber),
        recommendations: [],
        deepLinks: [portalLink, ...handoffLinks(message, locale)],
        mode: "rule",
      };
    }
  } else {
    const open = cases.filter((c) => OPEN_STATUSES.has(c.status));
    shown = (open.length > 0 ? open : cases).slice(0, 3);
  }

  if (shown.length === 0) {
    return {
      content: copy.none,
      recommendations: [],
      deepLinks: [portalLink, ...handoffLinks(message, locale)],
      mode: "rule",
    };
  }

  const lines = shown.map((c) => {
    const service =
      (c.service && (getServiceBySlug(c.service.slug, locale)?.name ?? c.service.name)) ||
      copy.unknownService;
    return copy.line(c, service, CASE_STATUS_LABELS[c.status][locale], formatDate(c.updatedAt, locale));
  });
  const notes: string[] = [];
  if (shown.some((c) => c.status === "pending_docs")) notes.push(copy.pendingDocs);
  if (shown.some((c) => /payment|milestone_due/.test(c.status))) notes.push(copy.payment);
  if (/approv|อนุมัติ/i.test(message)) notes.push(copy.approval);

  const caseLinks: ConciergeDeepLink[] = shown.map((c) => ({
    href: `/portal/cases/${c.id}`,
    label: c.caseNumber,
    kind: "search",
  }));

  return {
    content: [copy.intro, lines.join("\n"), ...notes, copy.more].join("\n\n"),
    recommendations: [],
    deepLinks: [...caseLinks, portalLink],
    mode: "rule",
  };
}

/** Used when the signed-in lookup fails: no data, just the portal and a person. */
export function bookingStatusUnavailableReply(message: string, locale: ConciergeLocale): ConciergeReply {
  const copy = COPY[locale];
  return {
    content:
      locale === "th"
        ? "ขออภัยค่ะ ตอนนี้โหลดข้อมูลการจองไม่ได้ ดูสถานะได้ที่ /portal/cases หรือทักทีมงานทาง WhatsApp หรือ LINE"
        : "Sorry — I couldn't load your bookings just now. You can see them at /portal/cases, or message our team on WhatsApp or LINE.",
    recommendations: [],
    deepLinks: [{ href: "/portal/cases", label: copy.portal, kind: "search" }, ...handoffLinks(message, locale)],
    mode: "rule",
  };
}
