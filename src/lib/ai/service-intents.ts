/**
 * Ask SiamEZ — which service is a customer message about?
 *
 * Fuzzy catalog search (Fuse) works for short keywords but fails on whole sentences
 * ("I have a UK driving license, how do I get a Thai one?") and misroutes shared words
 * ("car" → vehicle registration, "driver" → private driver). These phrase patterns
 * (EN + TH) are matching vocabulary only — no service facts live here.
 * The catalog keywords in src/config/service-catalog.ts stay untouched because site
 * search uses them too.
 */

type IntentPattern = { slug: string; re: RegExp; weight: number };

const PATTERNS: IntentPattern[] = [
  // Driver's licence
  { slug: "driver-license", re: /driv(?:er'?s?|ing)\s*licen[cs]e|\blicen[cs]e\b|\bidp\b|international driving|dlt (?:test|appointment)|ใบขับขี่|ใบอนุญาตขับขี่/i, weight: 4 },
  // Vehicle registration (ownership, plates, tax)
  { slug: "vehicle-registration", re: /transfer(?:ring)? (?:the |my )?ownership|ownership transfer|(?:register|registration of) (?:my |a |the )?(?:car|bike|motorbike|motorcycle|scooter|vehicle)|vehicle registration|green book|blue book|road tax|license plate|number plate|โอนรถ|โอนกรรมสิทธิ์|จดทะเบียนรถ|เล่มทะเบียน|ป้ายทะเบียน|ต่อภาษีรถ/i, weight: 4 },
  // Buying / selling a vehicle
  { slug: "car-motorbike-finder-selling-service", re: /\b(?:buy|buying|sell|selling|find)\b (?:me )?(?:a |my )?(?:used |second[- ]hand )?(?:car|bike|motorbike|motorcycle|scooter|big bike)|ซื้อรถ|ขายรถ|หารถ/i, weight: 3 },
  // Visas
  { slug: "visa-services", re: /\bvisa\b|immigration|extension of stay|extend my stay|90[- ]day report|re-?entry permit|\bdtv\b|non-?(?:immigrant|o|b)\b|retirement|วีซ่า|ตรวจคนเข้าเมือง|รายงานตัว\s*90/i, weight: 4 },
  // Translation
  { slug: "translation-services", re: /translat|notari[sz]|legali[sz]|certified (?:copy|translation)|แปลเอกสาร|แปล/i, weight: 4 },
  // Police clearance
  { slug: "police-clearance", re: /police (?:clearance|check|certificate)|criminal record|background check|good conduct|หนังสือรับรองความประพฤติ|ใบรับรองความประพฤติ|ตรวจประวัติ/i, weight: 5 },
  // Marriage registration
  { slug: "marriage-registration", re: /marr(?:y|ied|iage)|register (?:our|my) (?:marriage|wedding)|affirmation of freedom|amphur|จดทะเบียนสมรส|สมรส|แต่งงาน/i, weight: 4 },
  // Construction / repairs
  { slug: "construction-handyman", re: /renovat|repair|handyman|leak|plumb|electrician|wiring|painting|tiling|construction|fix (?:my|the|a)\b|ซ่อม|รีโนเวท|ต่อเติม|รั่ว|ช่าง/i, weight: 4 },
  // Real estate
  { slug: "real-estate-services", re: /\bcondo|apartment|\bhouse\b|villa|\bland\b|property|real estate|\brent(?:al|ing)?\b|lease|คอนโด|ที่ดิน|อสังหา|เช่าบ้าน|ซื้อบ้าน|บ้านเช่า/i, weight: 2 },
  // Airport / transport
  { slug: "transportation-services", re: /airport|pick[- ]?up|drop[- ]?off|shuttle|\btaxi\b|transfer (?:to|from) (?:the )?(?:airport|hotel)|รับส่ง|สนามบิน/i, weight: 3 },
  // Private driver
  { slug: "private-driver-service", re: /private driver|chauffeur|hire a driver|driver for (?:the|a) day|คนขับรถส่วนตัว|จ้างคนขับ/i, weight: 4 },
  // Events
  { slug: "event-planning-venue-services", re: /\bevent\b|\bparty\b|\bvenue\b|wedding (?:party|venue|reception)|จัดงาน|สถานที่จัดงาน|งานเลี้ยง/i, weight: 3 },
];

export type ServiceIntentMatch = { slug: string; score: number };

/** Services the message is about, best first (empty when none recognised). */
export function matchServiceIntents(message: string): ServiceIntentMatch[] {
  const scores = new Map<string, number>();
  for (const p of PATTERNS) {
    if (p.re.test(message)) scores.set(p.slug, (scores.get(p.slug) ?? 0) + p.weight);
  }
  return [...scores.entries()]
    .map(([slug, score]) => ({ slug, score }))
    .sort((a, b) => b.score - a.score);
}
