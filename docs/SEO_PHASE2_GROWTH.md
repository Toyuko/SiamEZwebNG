# SiamEZ SEO Phase 2 — Organic Growth Playbook

Companion to the Phase 1 technical foundation. Goal: turn ranking readiness into enquiries and bookings.

Public site: https://siam-ez.com  
Locales: `/en`, `/th`  
Do not invent services. Residential certificate is an **add-on** on driver’s licence (published price guide), not a standalone service page.

---

## 1. Google Search Console & Analytics checklist

### Connect / verify (manual)

1. Confirm Google Search Console property for `https://siam-ez.com` (Domain property preferred).
2. Ensure production env has `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` if using HTML-tag verification.
3. Submit sitemap: `https://siam-ez.com/sitemap.xml`.
4. Confirm GTM `GTM-T6C7CWGM` (or override via `NEXT_PUBLIC_GTM_ID`) fires GA4 page_view + conversions:
   - `service_book_click`
   - `line_clicked`
   - `whatsapp_clicked`
   - `phone_clicked`
   - `service_viewed`
   - booking / contact submit events already wired in app
5. Link GA4 ↔ GSC in Google Analytics Admin.

### Monitor weekly (do not invent numbers)

| Metric | Where | Action if poor |
|--------|--------|----------------|
| Indexed pages | GSC → Pages | Fix noindex/canonical/soft-404 |
| Crawled – not indexed | GSC → Pages | Improve content depth or remove thin URLs from sitemap |
| Duplicate without user-selected canonical | GSC → Pages | Check `buildPageMetadata` canonicals |
| Impressions / clicks / CTR / position | GSC → Performance | Rewrite titles/descriptions for queries with CTR &lt; ~2% and position &lt; 20 |
| Core Web Vitals | GSC → Experience / CrUX | Fix LCP/INP/CLS on failing URLs |

Search Console API is **not** wired in this repo. Connect GSC manually; optional later: Google APIs with OAuth for automated reports.

### Staging protection

Preview/non-production Vercel deploys auto-disallow all crawlers via `robots.ts` when `VERCEL_ENV !== "production"`. Keep that behaviour.

---

## 2. Content architecture — 18 high-intent article opportunities

Publish only after a human verifies legal/process accuracy. Suggested hub: `/en/guides/...` (route not created yet — implement when ready to publish).

| # | SEO title | Primary keyword | Secondary keywords | Intent | Suggested URL | Meta description | Internal links |
|---|-----------|-----------------|--------------------|--------|---------------|------------------|----------------|
| 1 | How to Get a Thai Driver’s Licence as a Foreigner (2026) | Thai driving licence for foreigners | convert foreign licence Thailand, DLT Bangkok | Informational → book | `/guides/thai-drivers-licence-foreigners` | Step-by-step guide for foreigners converting or applying for a Thai driver’s licence under current DLT rules. | `/services/driver-license`, `/driving-licence/apply`, `/directory` |
| 2 | Convert a Foreign Driver’s Licence in Thailand | Convert foreign driving licence Thailand | exchange licence Bangkok, DLT conversion | Commercial | `/guides/convert-foreign-drivers-licence-thailand` | What documents you need to convert a valid foreign licence and how SiamEZ coordinates the DLT visit. | `/services/driver-license`, `/driving-licence/apply` |
| 3 | Thai Driver’s Licence Renewal for Expats | Thai driving licence renewal | renew Thai licence Bangkok | Commercial | `/guides/thai-drivers-licence-renewal` | Renew a Thai car or motorcycle licence with bilingual support in Bangkok. | `/services/driver-license` |
| 4 | International Driving Permit (IDP) in Thailand | International driving permit Thailand | IDP Bangkok, IDP foreigners Thailand | Commercial | `/guides/international-driving-permit-thailand` | When you need an IDP in Thailand and how to obtain one with SiamEZ. | `/services/driver-license` |
| 5 | Residential Certificate for Thai Driver’s Licence | Residence certificate Thailand | proof of address DLT, residential certificate Bangkok | Commercial | `/guides/residential-certificate-thailand-drivers-licence` | Why DLT may ask for a residential certificate and how the SiamEZ add-on works with licence bookings. | `/services/driver-license` *(add-on, not a separate service)* |
| 6 | Getting Married in Thailand as a Foreigner | Getting married in Thailand as a foreigner | Thai marriage registration foreigners | Informational → book | `/guides/getting-married-thailand-foreigner` | Embassy affirmation, MFA legalisation, and Amphur registration explained for mixed-nationality couples. | `/services/marriage-registration`, `/services/translation-services`, `/directory` |
| 7 | MFA Legalisation for Marriage Documents in Thailand | MFA legalisation Thailand | Ministry of Foreign Affairs document legalization | Commercial | `/guides/mfa-legalisation-thailand` | What MFA legalisation is, typical timing, and when marriage or other filings require it. | `/services/marriage-registration`, `/services/translation-services` |
| 8 | Amphur Marriage Registration Checklist | Marriage registration in Thailand | Amphur marriage foreigners, Thai marriage certificate | Commercial | `/guides/amphur-marriage-registration-checklist` | Documents, witnesses, and day-of steps for district-office registration. | `/services/marriage-registration`, `/directory` |
| 9 | Certified Translation for Thai Government Offices | Certified translation Thailand | official document translation Bangkok | Commercial | `/guides/certified-translation-thailand` | When you need certified vs basic translation for immigration, Amphur, and embassies. | `/services/translation-services`, `/services/basic-translation` |
| 10 | Embassy Document Translation in Thailand | Embassy document translation Thailand | embassy affirmation translation | Commercial | `/guides/embassy-document-translation-thailand` | How translations support embassy affirmations and Thai government filings. | `/services/translation-services`, `/services/marriage-registration` |
| 11 | Police Clearance Certificate for Foreigners in Thailand | Police clearance Thailand foreigners | Thai police clearance visa | Commercial | `/guides/police-clearance-thailand-foreigners` | Documents, fingerprints, and how clearance supports visas and work filings. | `/services/police-clearance`, `/services/visa-services`, `/services/translation-services` |
| 12 | Thailand Visa Extension Help for Expats | Visa extension Thailand | Thailand visa services foreigners | Commercial | `/guides/thailand-visa-extension-help` | How to prepare extension paperwork and when to add translations or police clearance. | `/services/visa-services`, `/services/police-clearance` |
| 13 | Vehicle Registration in Bangkok for Foreigners | Vehicle registration foreigners Thailand | BKK plates, DLT registration Bangkok | Commercial | `/guides/vehicle-registration-bangkok-foreigners` | Home pickup, same-day BKK plates where eligible, and transfer paperwork. | `/services/vehicle-registration`, `/services/driver-license` |
| 14 | Buy a Motorcycle in Thailand as a Foreigner | Buy a motorcycle in Thailand as a foreigner | motorcycle finder Thailand | Commercial | `/guides/buy-motorcycle-thailand-foreigner` | Budgeting, inspection, negotiation, and registration after purchase. | `/services/car-motorbike-finder-selling-service`, `/vehicle/buy`, `/sales`, `/services/vehicle-registration` |
| 15 | Sell Your Motorcycle or Car in Thailand | Sell motorcycle Thailand | sell car Thailand expat | Commercial | `/guides/sell-motorcycle-car-thailand` | How SiamEZ screens buyers and handles transfer paperwork. | `/services/car-motorbike-finder-selling-service`, `/vehicle/sell`, `/services/vehicle-registration` |
| 16 | Motorcycle Registration Transfer Checklist | Motorcycle registration Thailand | transfer ownership motorcycle Thailand | Commercial | `/guides/motorcycle-registration-transfer` | Documents for buyers and sellers transferring a motorcycle at the DLT. | `/services/vehicle-registration`, `/directory` |
| 17 | Finding a DLT or Immigration Office in Thailand | Thai government office directory | DLT office Bangkok, Amphur near me | Navigational | `/guides/find-thai-government-office` | How to use the SiamEZ office directory before licence, marriage, or immigration visits. | `/directory`, `/services/driver-license`, `/services/marriage-registration` |
| 18 | What to Book First: Licence, Marriage, or Translation | Thailand services for foreigners | SiamEZ services Bangkok | Commercial investigation | `/guides/thailand-services-for-foreigners` | Decision tree for common expat admin tasks with links to the right SiamEZ service. | `/services`, priority service URLs, `/contact` |

### Publishing schedule (recommended)

| Week | Publish |
|------|---------|
| 1 | Articles 1, 6, 9 |
| 2 | Articles 2, 7, 14 |
| 3 | Articles 3, 11, 13 |
| 4 | Articles 4, 8, 15 |
| 5 | Articles 5, 10, 16 |
| 6 | Articles 12, 17, 18 |

Each article: one H1, scannable H2s, FAQ block only if unique, CTA to book + LINE, EN first then TH localisation (do not literal-translate keyword phrases when Thai search intent differs).

---

## 3. Internal linking rules

1. Every guide → 1–3 related `/services/{slug}` + book or LINE CTA.
2. Service pages → related services via `service-seo.ts` (`relatedSlugs` / `relatedPaths`).
3. Directory → licence / marriage / translation services (see hub copy).
4. Homepage → category grid + featured services (already).
5. Avoid footer spam; keep contextual in-body links.

---

## 4. Phase 2 code improvements shipped with this playbook

- Deeper body copy + FAQs for translation, police clearance, visas, basic translation, driver’s licence, vehicle registration, marriage.
- Conversion: service extras Book + LINE; service-specific sidebar help blurbs; homepage mobile LINE CTA.
- Richer related links (apply flow, directory, sales, vehicle intake, gallery).

---

## 5. Remaining gaps

- Thai body copy still English for most non-DL/event service pages (SEO/FAQ strings are bilingual).
- Guide routes not implemented until editorial sign-off.
- CrUX/Lighthouse baselines should be re-checked after each deploy.
- No Search Console API automation yet.
