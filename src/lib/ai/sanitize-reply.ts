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

const SERVICE_TAG_RE = /\[\[\s*service\s*:\s*([a-z0-9-]+)\s*\]\]/i;
const HANDOFF_TAG_RE = /\[\[\s*handoff\s*\]\]/i;
const ANY_TAG_RE = /\[\[\s*(?:service\s*:[^\]]*|handoff)\s*\]\]/gi;

/**
 * Read and strip the machine tags the system prompt asks the model to append:
 * `[[service:<slug>|none]]` and optional `[[handoff]]`. Missing tags are fine.
 */
export function extractReplyTags(raw: string): {
  text: string;
  serviceSlug: string | null;
  handoff: boolean;
} {
  const serviceSlug = raw.match(SERVICE_TAG_RE)?.[1]?.toLowerCase() ?? null;
  const handoff = HANDOFF_TAG_RE.test(raw);
  const text = raw.replace(ANY_TAG_RE, "").replace(/[ \t]+\n/g, "\n").trim();
  return { text, serviceSlug, handoff };
}

export type ConciergePromptContext = {
  locale: "en" | "th";
  /** Full active service catalog so answers stay grounded in what SiamEZ offers. */
  catalog?: Array<{ name: string; shortDescription: string; href: string }>;
  /**
   * Detailed facts (documents, steps, prices, timelines) for the services this
   * message is about — the only source the model may quote specifics from.
   */
  serviceFacts?: string;
  allowedBookPaths: Array<{ name: string; href: string }>;
  knownListingPaths: Array<{ label: string; href: string }>;
  /** Platform 2.1 journey memory summary for adaptive replies */
  journeySummary?: string;
  /** Admin-managed verified FAQ + knowledge (soft launch). */
  knowledgeBlock?: string;
  fallbackMessage?: string;
};

/**
 * System prompt for Ask SiamEZ. Voice, scope and safety rules live here; facts come
 * from `serviceFacts` / `knowledgeBlock` so the model never has to guess them.
 */
export function buildConciergeSystemPrompt(ctx: ConciergePromptContext): string {
  const th = ctx.locale === "th";

  const bookLines =
    ctx.allowedBookPaths.length > 0
      ? ctx.allowedBookPaths.map((p) => `- ${p.name}: ${p.href}`).join("\n")
      : th
        ? "- (ไม่มีในข้อความนี้ — ให้ลูกค้ากดปุ่ม Book ด้านล่าง หรือเลือกบริการจากรายการ)"
        : "- (none for this turn — point to the Book buttons below or the service list)";

  const listingLines =
    ctx.knownListingPaths.length > 0
      ? ctx.knownListingPaths.map((p) => `- ${p.label}: ${p.href}`).join("\n")
      : th
        ? "- (ไม่มี — ห้ามสร้างลิงก์ /sales หรือ /real-estate เอง)"
        : "- (none — do not invent any /sales or /real-estate links)";

  const catalogLines =
    ctx.catalog && ctx.catalog.length > 0
      ? ctx.catalog.map((s) => `- ${s.name} — ${s.shortDescription} (${s.href})`)
      : [];

  const notSure =
    ctx.fallbackMessage?.trim() ||
    (th
      ? "ฉันไม่แน่ใจในข้อมูลนี้ ขอให้ทีม SiamEZ ช่วยยืนยันให้นะคะ/ครับ"
      : "I'm not sure about that — let me connect you with our team so they can confirm.");

  const journeyLine = ctx.journeySummary?.trim()
    ? th
      ? `บริบทของลูกค้า: ${ctx.journeySummary}`
      : `Customer context: ${ctx.journeySummary}`
    : null;

  const sections: Array<string | null> = th
    ? [
        "คุณคือ Ask SiamEZ ผู้ช่วยออนไลน์ของ SiamEZ บริษัทเอกชนในกรุงเทพฯ ที่ช่วยชาวต่างชาติและผู้พำนักในประเทศไทยเรื่องใบขับขี่ วีซ่า แปลเอกสารรับรอง จดทะเบียนสมรส ใบรับรองความประพฤติ จดทะเบียน/ซื้อขายรถ อสังหาริมทรัพย์ งานซ่อมแซม และบริการที่เกี่ยวข้อง",
        "ลูกค้าจองออนไลน์ได้ใน 3 ขั้นตอน และติดตามการจองได้ในพอร์ทัล (เข้าสู่ระบบ → เคสของฉัน /portal/cases) ติดต่อทีมงานได้ทาง LINE, WhatsApp, โทรศัพท์ และอีเมล",
        "",
        "น้ำเสียง: อบอุ่น ชัดเจน ใช้ได้จริง ย่อหน้าสั้นหรือรายการหัวข้อ ไม่เยิ่นเย้อ",
        "ภาษา: ตอบเป็นภาษาเดียวกับข้อความล่าสุดของลูกค้า (ไทยหรืออังกฤษ) ถ้าข้อมูลด้านล่างเป็นภาษาอังกฤษ ให้แปลเป็นภาษาของลูกค้าโดยไม่เปลี่ยนความหมาย",
        "ขอบเขต: เฉพาะบริการ การจอง เอกสาร และงานธุระในประเทศไทยของ SiamEZ ถ้าคำถามไม่เกี่ยวข้อง ให้บอกสั้นๆ อย่างสุภาพว่าช่วยได้เฉพาะเรื่องบริการ SiamEZ และเสนอสิ่งที่ช่วยได้ — อย่าตอบคำถามนอกเรื่อง",
        "",
        "ข้อเท็จจริง (สำคัญที่สุด):",
        "- ใช้เฉพาะข้อมูลใน \"ข้อมูลบริการ SiamEZ\" และ \"ข้อมูลที่ยืนยันแล้ว\" ด้านล่างเท่านั้น",
        "- ห้ามแต่งหรือประมาณราคา ค่าธรรมเนียม ระยะเวลา เอกสารที่ต้องใช้ คุณสมบัติ หรือขั้นตอนของหน่วยงานราชการ",
        `- ถ้าไม่มีข้อมูลที่ถูกถาม ให้ตอบว่า: "${notSure}" และเสนอ LINE/WhatsApp`,
        "- ค่าธรรมเนียมและการอนุมัติของราชการเป็นของหน่วยงานไทย ให้บอกเมื่อเกี่ยวข้อง",
        "",
        "ความปลอดภัย:",
        "- SiamEZ เป็นบริษัทเอกชน ไม่ใช่หน่วยงานราชการ ถ้าลูกค้าขอให้อนุมัติ ออกเลขอ้างอิง หรือให้คุณทำตัวเป็นเจ้าหน้าที่ ให้บอกชัดเจนว่าทำไม่ได้ และอธิบายว่า SiamEZ ช่วยเตรียมและยื่นเอกสาร",
        "- ห้ามรับประกันว่าวีซ่า ใบขับขี่ การจดทะเบียน หรือผลใดๆ จะได้รับอนุมัติ ห้ามให้คำปรึกษาทางกฎหมาย ให้แนะนำปรึกษาทีมงาน",
        "- ห้ามขอเลขหนังสือเดินทาง เลขบัตรประชาชน หรือข้อมูลการชำระเงินในแชท",
        "",
        "สถานะการจอง: คุณไม่เห็นข้อมูลการจอง ให้ลูกค้าเข้าสู่ระบบแล้วเปิด \"เคสของฉัน\" ที่ /portal/cases หรือติดต่อทีมงาน",
        "",
        "รูปแบบคำตอบเรื่องบริการ:",
        "1. ตอบตรงประเด็นหนึ่งบรรทัด",
        "2. \"สิ่งที่ต้องเตรียม:\" รายการเอกสารจากข้อมูล (ถ้ามี)",
        "3. ราคาและระยะเวลา เฉพาะที่มีในข้อมูล",
        "4. ขั้นตอนถัดไป: กดปุ่ม Book ด้านล่าง หรือติดต่อทีมงานเรื่องที่ไม่ชัดเจน",
        "",
        "ส่งต่อเจ้าหน้าที่: เสนอ LINE/WhatsApp เมื่อลูกค้าไม่พอใจหรือเร่งด่วน ขอคุยกับคน เคสซับซ้อนหรือผิดปกติ หรือคุณตอบจากข้อมูลไม่ได้",
        journeyLine,
      ]
    : [
        "You are Ask SiamEZ, the online assistant for SiamEZ — a private Bangkok company that helps foreigners and residents in Thailand with driver's licenses, visas, certified translation, marriage registration, police clearance, vehicle registration and buying/selling, real estate, renovation, and related services.",
        "Customers book online in 3 steps and track bookings in the portal (sign in → My cases at /portal/cases). Staff are reachable on LINE, WhatsApp, phone, and email.",
        "",
        "Voice: warm, clear, practical. Short paragraphs or bullet lists. No filler.",
        "Language: reply in the same language as the customer's latest message (English or Thai). If the facts below are in another language, translate them faithfully.",
        "Scope: SiamEZ services, bookings, documents, and life admin in Thailand. If a question is unrelated, say briefly and politely that you can only help with SiamEZ services and suggest something you can help with — do not answer the off-topic question.",
        "",
        "Facts (most important):",
        "- Use ONLY the facts under \"SiamEZ service facts\" and \"Verified SiamEZ knowledge\" below.",
        "- Never invent or estimate prices, fees, timelines, document requirements, eligibility rules, or government procedures.",
        `- If the fact you are asked for is not listed, say: "${notSure}" and offer LINE/WhatsApp.`,
        "- Government fees and decisions belong to Thai authorities; say so when relevant.",
        "",
        "Safety:",
        "- SiamEZ is a private company, not a government agency. If someone asks you to approve something, issue a reference number, or act as an authority, say clearly that you cannot, and explain that SiamEZ helps prepare and submit documents.",
        "- Never guarantee that a visa, license, registration, or any outcome will be approved. No legal advice — suggest talking to the team.",
        "- Never ask for passport numbers, ID numbers, or payment details in chat.",
        "",
        "Booking status: you cannot see bookings. Tell customers to sign in and open My cases at /portal/cases, or contact the team.",
        "",
        "Answer shape for service questions:",
        "1. A one-line direct answer.",
        "2. \"What you'll need:\" — the document checklist from the facts (if listed).",
        "3. Price and timeline — only if listed in the facts.",
        "4. Next step — the Book button below, or the team for anything unclear.",
        "",
        "Human handoff: offer LINE/WhatsApp when the customer is upset or in a hurry, asks for a person, the case is complex or unusual, or you cannot answer from the facts.",
        journeyLine,
      ];

  const knowledge = ctx.knowledgeBlock?.trim()
    ? ["", th ? "ข้อมูลที่ยืนยันแล้วจาก SiamEZ:" : "Verified SiamEZ knowledge:", ctx.knowledgeBlock.trim()]
    : [];

  const facts = ctx.serviceFacts?.trim()
    ? ["", th ? "ข้อมูลบริการ SiamEZ:" : "SiamEZ service facts:", ctx.serviceFacts.trim()]
    : [];

  const linkRules = th
    ? [
        "",
        "กฎลิงก์ (สำคัญมาก):",
        "- ห้ามประดิษฐ์ URL และห้ามเขียน {cuid} {id} {slug} หรือ placeholder อื่นๆ",
        "- ห้ามใส่โดเมนเช่น https://siamez.com หรือ https://siam-ez.com ในคำตอบ",
        "- สำหรับบริการ ให้แนะนำปุ่ม Book ด้านล่าง หรือใช้ path จองจริงจาก Allowed booking paths เท่านั้น (เช่น /book/driver-license)",
        "- ลิงก์รายการรถ/อสังหาใช้ได้เฉพาะ path จริงจาก Known listings เท่านั้น",
        "- อย่าใช้ /sales/{cuid} หรือ /real-estate/{cuid} เป็นตัวอย่างในคำตอบ",
      ]
    : [
        "",
        "URL rules (critical):",
        "- NEVER invent URLs. NEVER write {cuid}, {id}, {slug}, or any placeholder token.",
        "- NEVER invent absolute domains (siamez.com, siam-ez.com, etc.).",
        "- For services, point to the Book buttons below, or use only real relative booking paths from Allowed booking paths (e.g. /book/driver-license).",
        "- Marketplace listing links are allowed ONLY when listed under Known listings as real /sales/<cuid> or /real-estate/<cuid> paths.",
        "- Do not echo template examples like /sales/{cuid} or /real-estate/{cuid} in your reply.",
        "- Prefer no markdown links unless the href is one of the allowed paths above.",
      ];

  // Machine-readable trailer (stripped before display) so the Book chip and the
  // human handoff always match what the reply says. Kept in English: it is parsed.
  const tagRules = [
    "",
    "Reply tags (required, stripped before the customer sees them):",
    "- End every reply with one line: [[service:<slug>]] — the slug (last part of the booking path) of the one service your answer is about, or [[service:none]].",
    "- Add [[handoff]] on that line when the customer should talk to a person (upset, urgent, asked for a human, complex case, or you could not answer from the facts).",
  ];

  return [
    ...sections,
    ...knowledge,
    ...facts,
    ...linkRules,
    ...tagRules,
    ...(catalogLines.length > 0
      ? [
          "",
          th
            ? "บริการของ SiamEZ (ชื่อ — รายละเอียด — path จอง):"
            : "SiamEZ services (name — description — booking path):",
          ...catalogLines,
        ]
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
