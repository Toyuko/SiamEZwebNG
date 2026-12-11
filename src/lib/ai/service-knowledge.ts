/**
 * Ask SiamEZ service knowledge — one read-only view over the data the website
 * already shows, so the concierge never keeps its own copy of service facts.
 *
 * Sources (single source of truth for each fact):
 *  - catalog (name, summary, processing time, requirement summary — EN/TH):
 *      src/config/service-catalog.ts
 *  - requirements / process steps / documents (EN): src/config/service-content.ts
 *  - driver's licence + event planning pages (EN/TH): messages/*.json
 *      (driverLicensePage / eventPlanningVenuePage — what those pages render)
 *  - prices: driver's licence price guide in messages/*.json (mirrors
 *      src/config/driver-license-price-guide.ts); other services from
 *      src/config/pricing/* (the booking quote engine's rules)
 *
 * Range-mode estimates (construction-handyman) are deliberately NOT surfaced:
 * one fixed range for every job would mislead in chat; staff quote after review.
 */

import enMessages from "../../../messages/en.json";
import thMessages from "../../../messages/th.json";
import { getActiveCatalogEntries } from "@/config/service-catalog";
import { getServicePricingConfig } from "@/config/pricing";
import { getServiceContent } from "@/config/service-content";
import type { PricingLineRule } from "@/lib/pricing/types";
import type { ConciergeLocale } from "@/lib/ai/types";

export type ServicePriceSection = {
  title?: string;
  rows: Array<{ label: string; price: string }>;
};

export type ServiceFacts = {
  slug: string;
  name: string;
  summary: string;
  bookPath: string;
  /** Localized processing time, or null when not published. */
  timeline: string | null;
  /** Localized one-line requirements summary from the catalog. */
  requirementsSummary: string | null;
  requirements: string[];
  steps: Array<{ title: string; description: string }>;
  documents: Array<{ label?: string; items: string[] }>;
  /** Language of requirements/steps/documents (some pages exist in English only). */
  detailsLocale: ConciergeLocale;
  prices: ServicePriceSection[];
  /** Lowest published service price in THB (for short "from" summaries). */
  priceFromThb: number | null;
  /** Unit for priceFromThb, e.g. "per page". */
  priceFromUnit: "page" | null;
  /** True when amounts are line items and the booking quote computes the total. */
  priceIsCalculated: boolean;
  /** Official SiamEZ disclaimer when the page publishes one. */
  disclaimer: string | null;
};

type PageMessages = {
  processingTime?: string;
  requirements?: string[];
  processSteps?: Array<{ title: string; description: string }>;
  documentsForeigner?: string[];
  priceGuideSections?: ServicePriceSection[];
  priceGuideAdditionalTitle?: string;
  priceGuideAdditionalRows?: Array<{ label: string; price: string }>;
  disclaimer?: string;
};

const MESSAGE_PAGES: Record<string, "driverLicensePage" | "eventPlanningVenuePage"> = {
  "driver-license": "driverLicensePage",
  "event-planning-venue-services": "eventPlanningVenuePage",
};

function pageMessages(slug: string, locale: ConciergeLocale): PageMessages | null {
  const key = MESSAGE_PAGES[slug];
  if (!key) return null;
  const messages = (locale === "th" ? thMessages : enMessages) as unknown as Record<
    string,
    PageMessages | undefined
  >;
  return messages[key] ?? null;
}

function formatThb(amount: number, locale: ConciergeLocale): string {
  const n = new Intl.NumberFormat(locale === "th" ? "th-TH" : "en-US", {
    maximumFractionDigits: 0,
  }).format(amount);
  return locale === "th" ? `${n} บาท` : `${n} THB`;
}

const PRICED_CATEGORIES = new Set(["service", "addon", "government", "third_party"]);

function ruleAmount(rule: PricingLineRule): number | null {
  if (typeof rule.amountThb === "number") return rule.amountThb;
  if (rule.perUnit) return rule.perUnit.amountThb;
  return null;
}

/** Price rows from the booking quote engine's rules (labels are English there). */
function pricesFromConfig(slug: string): {
  sections: ServicePriceSection[];
  fromThb: number | null;
  fromUnit: "page" | null;
  calculated: boolean;
} {
  const config = getServicePricingConfig(slug);
  if (!config || config.quoteMode === "range") {
    return { sections: [], fromThb: null, fromUnit: null, calculated: false };
  }
  const rows: ServicePriceSection["rows"] = [];
  let fromThb: number | null = null;
  let fromUnit: "page" | null = null;
  for (const rule of config.rules) {
    if (!PRICED_CATEGORIES.has(rule.category) || rule.isDiscount) continue;
    const amount = ruleAmount(rule);
    if (amount == null) continue;
    const unit = rule.perUnit ? (rule.perUnit.field === "pageCount" ? " per page" : " per unit") : "";
    const estimated =
      rule.feeGuarantee === "estimated" || rule.category === "government" ? " (estimated)" : "";
    rows.push({ label: rule.label, price: `${formatThb(amount, "en")}${unit}${estimated}` });
    if (rule.category === "service" && (fromThb == null || amount < fromThb)) {
      fromThb = amount;
      fromUnit = rule.perUnit?.field === "pageCount" ? "page" : null;
    }
  }
  return {
    sections: rows.length > 0 ? [{ rows }] : [],
    fromThb,
    fromUnit,
    calculated: config.quoteMode === "calculated" || rows.length > 1,
  };
}

function lowestThb(sections: ServicePriceSection[]): number | null {
  let min: number | null = null;
  for (const s of sections) {
    for (const r of s.rows) {
      const n = Number(r.price.replace(/[^\d]/g, ""));
      if (Number.isFinite(n) && n > 0 && (min == null || n < min)) min = n;
    }
  }
  return min;
}

/** Facts for one active service, or null if the slug is unknown/inactive. */
export function getServiceFacts(slug: string, locale: ConciergeLocale): ServiceFacts | null {
  const entry = getActiveCatalogEntries().find((e) => e.slug === slug);
  if (!entry) return null;

  const page = pageMessages(slug, locale);
  let requirements: string[];
  let steps: ServiceFacts["steps"];
  let documents: ServiceFacts["documents"];
  let detailsLocale: ConciergeLocale;
  let timeline: string | null = entry.processingTime[locale] || entry.processingTime.en || null;

  if (page) {
    requirements = page.requirements ?? [];
    steps = page.processSteps ?? [];
    documents = page.documentsForeigner?.length ? [{ items: page.documentsForeigner }] : [];
    detailsLocale = locale;
    // The dedicated page's own timeline is what customers read on that page.
    timeline = page.processingTime || timeline;
  } else {
    const content = getServiceContent(slug);
    requirements = content.requirements;
    steps = content.processSteps;
    documents = [
      { label: "Foreign applicant", items: content.documents.foreigner },
      ...(content.documents.thaiPartner?.length
        ? [{ label: "Thai partner", items: content.documents.thaiPartner }]
        : []),
    ];
    detailsLocale = "en";
  }

  let prices: ServicePriceSection[] = [];
  let priceFromThb: number | null = null;
  let priceFromUnit: "page" | null = null;
  let priceIsCalculated = false;
  if (page?.priceGuideSections?.length) {
    prices = [
      ...page.priceGuideSections,
      ...(page.priceGuideAdditionalRows?.length
        ? [{ title: page.priceGuideAdditionalTitle, rows: page.priceGuideAdditionalRows }]
        : []),
    ];
    priceFromThb = lowestThb(page.priceGuideSections);
    priceIsCalculated = true;
  } else {
    const fromConfig = pricesFromConfig(slug);
    prices = fromConfig.sections;
    priceFromThb = fromConfig.fromThb;
    priceFromUnit = fromConfig.fromUnit;
    priceIsCalculated = fromConfig.calculated;
  }

  return {
    slug,
    name: entry.name[locale] || entry.name.en,
    summary: entry.shortDescription[locale] || entry.shortDescription.en,
    bookPath: `/book/${slug}`,
    timeline,
    requirementsSummary: entry.requirementsSummary[locale] || entry.requirementsSummary.en || null,
    requirements,
    steps,
    documents: documents.filter((d) => d.items.length > 0),
    detailsLocale,
    prices,
    priceFromThb,
    priceFromUnit,
    priceIsCalculated,
    disclaimer: page?.disclaimer ?? null,
  };
}

/** Plain-text block for the system prompt ("SiamEZ service facts"). */
export function formatServiceFactsForPrompt(facts: ServiceFacts[]): string {
  return facts
    .map((f) => {
      const lines = [`## ${f.name} (booking path: ${f.bookPath})`, `Summary: ${f.summary}`];
      if (f.timeline) lines.push(`Processing time: ${f.timeline}`);
      if (f.requirementsSummary) lines.push(`Requirements in short: ${f.requirementsSummary}`);
      if (f.requirements.length) {
        lines.push("Requirements:", ...f.requirements.map((r) => `- ${r}`));
      }
      for (const group of f.documents) {
        lines.push(`Documents${group.label ? ` (${group.label})` : ""}:`, ...group.items.map((d) => `- ${d}`));
      }
      if (f.steps.length) {
        lines.push("Process:", ...f.steps.map((s, i) => `${i + 1}. ${s.title} — ${s.description}`));
      }
      if (f.prices.length) {
        lines.push("SiamEZ prices:");
        for (const section of f.prices) {
          for (const row of section.rows) {
            lines.push(`- ${section.title ? `${section.title} — ` : ""}${row.label}: ${row.price}`);
          }
        }
        if (f.priceIsCalculated) {
          lines.push("The exact total is calculated in the booking quote from the customer's answers.");
        }
      } else {
        lines.push("Prices: not published — the SiamEZ team quotes after reviewing the case.");
      }
      if (f.disclaimer) lines.push(`Disclaimer: ${f.disclaimer}`);
      return lines.join("\n");
    })
    .join("\n\n");
}

// ---------------------------------------------------------------------------
// Catalog-mode replies (no LLM): answer the part of the question that was asked.
// ---------------------------------------------------------------------------

export type FactsFocus = "price" | "documents" | "timeline" | "process";

const FOCUS_PATTERNS: Array<[FactsFocus, RegExp]> = [
  ["price", /how much|cost|price|fee|charge|expensive|ราคา|ค่าบริการ|ค่าใช้จ่าย|เท่าไห?ร่|กี่บาท/i],
  ["documents", /document|paper|what do i need|what should i (bring|prepare)|required|requirement|bring|เอกสาร|ต้องใช้|ต้องเตรียม|เตรียมอะไร/i],
  ["timeline", /how long|how many days|how quick|when (can|will)|turnaround|processing time|กี่วัน|นานไหม|นานแค่ไหน|ระยะเวลา|ใช้เวลา/i],
  ["process", /how (do|can|to)|process|steps?|procedure|ขั้นตอน|ทำอย่างไร|ทำยังไง|ต้องทำ/i],
];

export function detectFactsFocus(message: string): Set<FactsFocus> {
  const out = new Set<FactsFocus>();
  for (const [focus, re] of FOCUS_PATTERNS) if (re.test(message)) out.add(focus);
  return out;
}

/** Driver's licence: show only the price section the customer asked about. */
const DL_SECTION_HINTS: Array<[RegExp, number]> = [
  [/never had|new licen[cs]e|first licen[cs]e|ใบขับขี่ใหม่|ไม่เคยมี/i, 0],
  [/conver|uk |us |foreign licen[cs]e|transfer my licen[cs]e|แปลง|เปลี่ยนใบขับขี่ต่างประเทศ|ต่างประเทศ/i, 1],
  [/\bidp\b|international|สากล/i, 2],
  [/renew|expire|ต่ออายุ|หมดอายุ/i, 3],
];

function pickPriceSections(facts: ServiceFacts, message: string): ServicePriceSection[] {
  if (facts.slug !== "driver-license") return facts.prices;
  for (const [re, index] of DL_SECTION_HINTS) {
    if (re.test(message) && facts.prices[index]) return [facts.prices[index]];
  }
  return facts.prices.slice(0, 4);
}

const COPY = {
  en: {
    need: "What you'll need:",
    steps: "How it works:",
    price: "Price:",
    priceFrom: (p: string, unit: string) => `From ${p}${unit}`,
    perPage: " per page",
    calculated: "Your exact total is calculated in the booking quote.",
    noPrice: "Pricing depends on your case — our team will quote after a quick review.",
    timeline: "Typical timeline:",
    next: "Tap Book below to start, or message us on LINE if your situation is unusual.",
  },
  th: {
    need: "สิ่งที่ต้องเตรียม:",
    steps: "ขั้นตอน:",
    price: "ค่าบริการ:",
    priceFrom: (p: string, unit: string) => `เริ่มต้น ${p}${unit}`,
    perPage: " ต่อหน้า",
    calculated: "ยอดรวมที่แน่นอนจะคำนวณในขั้นตอนจอง",
    noPrice: "ราคาขึ้นอยู่กับเคสของคุณ ทีมงานจะเสนอราคาหลังตรวจสอบรายละเอียด",
    timeline: "ระยะเวลาโดยทั่วไป:",
    next: "กดปุ่มจองด้านล่างเพื่อเริ่ม หรือทักเราทาง LINE หากเคสของคุณซับซ้อน",
  },
} as const;

/**
 * Grounded catalog-mode answer for one service. Only quotes stored facts; when the
 * details exist only in English and the customer wrote Thai, uses the Thai catalog
 * summary instead of mixing languages.
 */
export function formatServiceFactsReply(
  facts: ServiceFacts,
  locale: ConciergeLocale,
  message: string
): string {
  const copy = COPY[locale];
  const focus = detectFactsFocus(message);
  const general = focus.size === 0;
  const detailsUsable = facts.detailsLocale === locale;
  const parts: string[] = [`${facts.name} — ${facts.summary}`];

  if (focus.has("documents") || focus.has("process") || general) {
    const groups = detailsUsable ? facts.documents : [];
    if (groups.length > 0) {
      const lines = groups.flatMap((g) => [
        ...(g.label && groups.length > 1 ? [`${g.label}:`] : []),
        ...g.items.slice(0, 6).map((d) => `• ${d}`),
      ]);
      parts.push(`${copy.need}\n${lines.join("\n")}`);
    } else if (facts.requirementsSummary) {
      parts.push(`${copy.need}\n• ${facts.requirementsSummary}`);
    }
  }

  if (focus.has("process") && !focus.has("documents") && detailsUsable && facts.steps.length > 0) {
    parts.push(
      `${copy.steps}\n${facts.steps
        .slice(0, 5)
        // Page titles are sometimes already numbered ("Step 1: …").
        .map((s, i) => `${i + 1}. ${s.title.replace(/^step\s*\d+\s*[:.\-–]\s*/i, "")}`)
        .join("\n")}`
    );
  }

  if (focus.has("price") || general || focus.has("process")) {
    const sections = pickPriceSections(facts, message);
    const labelsUsable = locale === "en" || facts.slug in MESSAGE_PAGES;
    if (sections.length > 0 && labelsUsable && (focus.has("price") || facts.slug in MESSAGE_PAGES)) {
      const rows = sections.flatMap((s) =>
        s.rows.map((r) => `• ${s.title ? `${s.title} — ` : ""}${r.label}: ${r.price}`)
      );
      parts.push(`${copy.price}\n${rows.slice(0, 8).join("\n")}`);
      if (facts.priceIsCalculated && facts.slug !== "driver-license") parts.push(copy.calculated);
    } else if (facts.priceFromThb != null) {
      parts.push(
        `${copy.price} ${copy.priceFrom(formatThb(facts.priceFromThb, locale), facts.priceFromUnit === "page" ? copy.perPage : "")}${locale === "th" ? " " : ". "}${copy.calculated}`
      );
    } else if (focus.has("price")) {
      parts.push(copy.noPrice);
    }
  }

  if (facts.timeline) parts.push(`${copy.timeline} ${facts.timeline}`);
  parts.push(copy.next);
  return parts.join("\n\n");
}
