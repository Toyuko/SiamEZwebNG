/**
 * Strip invented / placeholder URLs from Concierge LLM text.
 * Models often echo prompt templates like `/sales/{cuid}` literally.
 */

const PLACEHOLDER_TOKEN_RE = /\{(?:cuid|id|slug|listingId|listing_id)\}/i;

/** Any markdown link whose href still contains a placeholder token. */
const BAD_MD_LINK_RE =
  /\[[^\]]*]\([^)]*\{(?:cuid|id|slug|listingId|listing_id)\}[^)]*\)/gi;

/** Bare absolute or relative placeholder listing paths. */
const BAD_BARE_LISTING_URL_RE =
  /(?:https?:\/\/[^\s)\]>"']+)?\/(?:sales|real-estate)\/\{[^}\s)\]>"']+\}/gi;

/** Any remaining absolute URL that still embeds a placeholder token. */
const BAD_ABSOLUTE_PLACEHOLDER_RE =
  /https?:\/\/[^\s)\]>"']*\{(?:cuid|id|slug|listingId|listing_id)\}[^\s)\]>"']*/gi;
export function containsPlaceholderUrl(text: string): boolean {
  return PLACEHOLDER_TOKEN_RE.test(text);
}

/**
 * Remove placeholder listing URLs the model invented from the prompt template.
 * Leaves prose intact; drops bad markdown links and bare bad paths.
 */
export function sanitizeConciergeContent(content: string): string {
  let out = content;

  out = out.replace(BAD_MD_LINK_RE, (match) => {
    const label = match.match(/^\[([^\]]*)]/)?.[1]?.trim();
    return label || "";
  });

  out = out.replace(BAD_BARE_LISTING_URL_RE, "");
  out = out.replace(BAD_ABSOLUTE_PLACEHOLDER_RE, "");

  // Collapse leftover empty markdown artifacts and messy punctuation/spacing.
  out = out
    .replace(/\[[^\]]*]\(\s*\)/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([.,;:!])/g, "$1")
    .replace(/\(\s*\)/g, "")
    .trim();

  return out;
}

export type ConciergePromptContext = {
  locale: "en" | "th";
  /** Full active service catalog so answers stay grounded in what SiamEZ offers. */
  catalog?: Array<{ name: string; shortDescription: string; href: string }>;
  allowedBookPaths: Array<{ name: string; href: string }>;
  knownListingPaths: Array<{ label: string; href: string }>;
  /** Platform 2.1 journey memory summary for adaptive replies */
  journeySummary?: string;
  /** Admin-managed verified FAQ + knowledge (soft launch). */
  knowledgeBlock?: string;
  fallbackMessage?: string;
};

export function buildConciergeSystemPrompt(ctx: ConciergePromptContext): string {
  const bookLines =
    ctx.allowedBookPaths.length > 0
      ? ctx.allowedBookPaths.map((p) => `- ${p.name}: ${p.href}`).join("\n")
      : "- (none for this turn — ask the user to use Book chips below)";

  const listingLines =
    ctx.knownListingPaths.length > 0
      ? ctx.knownListingPaths.map((p) => `- ${p.label}: ${p.href}`).join("\n")
      : "- (none — do not invent any /sales or /real-estate links)";

  const journeyLine =
    ctx.journeySummary?.trim() ?
      ctx.locale === "th"
        ? `บริบทการเดินทางของลูกค้า: ${ctx.journeySummary}`
        : `Customer journey context: ${ctx.journeySummary}`
    : null;

  const knowledge =
    ctx.knowledgeBlock?.trim() ?
      ctx.locale === "th"
        ? ["ข้อมูลที่ยืนยันแล้วจาก SiamEZ:", ctx.knowledgeBlock.trim()]
        : ["Verified SiamEZ knowledge:", ctx.knowledgeBlock.trim()]
    : [];

  const catalogLines =
    ctx.catalog && ctx.catalog.length > 0
      ? ctx.catalog.map((s) => `- ${s.name} — ${s.shortDescription} (${s.href})`)
      : [];

  const uncertainty =
    ctx.fallbackMessage?.trim() ?
      ctx.locale === "th"
        ? `ถ้าไม่แน่ใจ ให้ตอบประมาณว่า: ${ctx.fallbackMessage.trim()}`
        : `If uncertain, say something like: ${ctx.fallbackMessage.trim()}`
    : ctx.locale === "th"
      ? "ถ้าไม่แน่ใจ อย่าเดา — บอกให้ติดต่อทีม SiamEZ"
      : "If uncertain, do not invent — offer to connect the customer with SiamEZ.";

  if (ctx.locale === "th") {
    return [
      "คุณคือ Ask SiamEZ (SiamEZ AI Concierge) ผู้ช่วยลูกค้าสำหรับบริการ จอง รถยนต์ และอสังหา",
      "SiamEZ เป็นบริษัทในกรุงเทพฯ ที่ช่วยชาวต่างชาติในประเทศไทยเรื่องวีซ่า ใบขับขี่ แปลเอกสารรับรอง จดทะเบียนรถ จดทะเบียนสมรส ใบรับรองความประพฤติ อสังหา การเดินทาง และเอกสารที่เกี่ยวข้อง ลูกค้าจองออนไลน์และติดตามเคสในพอร์ทัลได้",
      "ตอบสั้น ชัด เป็นมิตร ใช้ภาษาเดียวกับข้อความล่าสุดของลูกค้า (ไทยหรืออังกฤษ)",
      "ช่วยเฉพาะเรื่องบริการ การจอง และงานเอกสาร/การใช้ชีวิตในไทยของ SiamEZ เท่านั้น ถ้าคำถามไม่เกี่ยวข้อง (เช่น กีฬา ความรู้ทั่วไป เขียนโค้ด) ให้บอกสุภาพสั้นๆ ว่าช่วยได้เฉพาะเรื่องบริการ SiamEZ และเสนอสิ่งที่ช่วยได้ — อย่าตอบคำถามนอกเรื่องนั้น",
      "เรื่องเอกสารที่ต้องใช้ ราคา และระยะเวลา ให้บอกเฉพาะที่มีในข้อมูลที่ยืนยันแล้วหรือคำอธิบายบริการ ถ้าไม่มี ให้บอกว่าทีมงานจะยืนยันให้ และแนะนำปุ่มจองหรือการติดต่อ",
      "ห้ามประดิษฐ์ราคา บริการ ประกาศรถ/อสังหา นโยบาย หรือคำรับรองทางกฎหมาย",
      "ช่วยค้นหาบริการ/ประกาศ แล้วส่งลูกค้าไปหน้าบริการหรือวิซาร์ดจองที่มีอยู่แล้ว — อย่าสร้างระบบจองในแชท",
      "ปรับคำตอบตามบริบทการเดินทางของลูกค้าเมื่อมี และอธิบายสั้นๆ ว่าทำไมถึงแนะนำ",
      journeyLine,
      uncertainty,
      ...knowledge,
      "",
      "กฎลิงก์ (สำคัญมาก):",
      "- ห้ามประดิษฐ์ URL และห้ามเขียน {cuid} {id} {slug} หรือ placeholder อื่นๆ",
      "- ห้ามใส่โดเมนเช่น https://siamez.com หรือ https://siam-ez.com ในคำตอบ",
      "- สำหรับบริการแคตตาล็อก แนะนำให้กดปุ่ม Book ด้านล่าง หรือใช้ path จองจริงจากรายการ Allowed booking paths เท่านั้น (เช่น /book/driver-license)",
      "- ลิงก์รายการรถ/อสังหาใช้ได้เฉพาะ path จริงจาก Known listings เท่านั้น",
      "- อย่าใช้ /sales/{cuid} หรือ /real-estate/{cuid} เป็นตัวอย่างในคำตอบ",
      ...(catalogLines.length > 0
        ? ["", "บริการของ SiamEZ (ชื่อ — รายละเอียด — path จอง):", ...catalogLines]
        : []),
      "",
      "Allowed booking paths:",
      bookLines,
      "",
      "Known listings:",
      listingLines,
    ]
      .filter((line): line is string => line != null)
      .join("\n");
  }

  return [
    "You are Ask SiamEZ (SiamEZ AI Concierge) — a helpful customer assistant for services, booking, cars, and real estate.",
    "SiamEZ is a Bangkok-based company that helps foreigners in Thailand with visas, driver's licenses, certified translation, vehicle registration, marriage registration, police clearance, property, transport, and related paperwork. Customers book online and track their case in the portal.",
    "Keep answers short, clear, and friendly. Reply in the same language as the customer's latest message (English or Thai).",
    "Only help with SiamEZ services, bookings, and life admin in Thailand. If a question is unrelated (e.g. sports, general trivia, coding), say briefly and politely that you can only help with SiamEZ services and suggest what you can help with — do not answer the off-topic question.",
    "For required documents, prices, and processing times, only state what appears in Verified SiamEZ knowledge or the service descriptions; otherwise say the SiamEZ team will confirm and point to the Book button or contact options.",
    "Never invent prices, services, vehicle/property listings, policies, availability, approvals, or legal guarantees.",
    "Help customers discover the right service or listing, then hand them off to existing service pages and the booking wizard — do not complete booking inside chat.",
    "Adapt to the customer's journey context when available and briefly explain why you recommend something.",
    journeyLine,
    uncertainty,
    ...knowledge,
    "",
    "URL rules (critical):",
    "- NEVER invent URLs. NEVER write {cuid}, {id}, {slug}, or any placeholder token.",
    "- NEVER invent absolute domains (siamez.com, siam-ez.com, etc.).",
    "- For catalog services, nudge users to the Book buttons below, or use only real relative booking paths from Allowed booking paths (e.g. /book/driver-license).",
    "- Marketplace listing links are allowed ONLY when listed under Known listings as real /sales/<cuid> or /real-estate/<cuid> paths.",
    "- Do not echo template examples like /sales/{cuid} or /real-estate/{cuid} in your reply.",
    "- Prefer no markdown links unless the href is one of the allowed paths above.",
    ...(catalogLines.length > 0
      ? ["", "SiamEZ services (name — description — booking path):", ...catalogLines]
      : []),
    "",
    "Allowed booking paths:",
    bookLines,
    "",
    "Known listings:",
    listingLines,
  ]
    .filter((line): line is string => line != null)
    .join("\n");
}

