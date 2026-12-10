# SiamEZ public site audit: design, UX, performance, SEO, a11y

**Date:** 2026-12-10 · **Branch:** `main` @ `c3305ba` · **Status:** audit only. No source changes have been made.

Method: code inspection, the production build (`npm run build`), local `next start` on :3100, the live HTML of
https://siam-ez.com/en and /th fetched with curl, and Lighthouse 12.8.2 (headless Chrome, run through `npx`,
not added to the project). Contrast ratios were computed with the WCAG formula.

---

## 0. Baseline checks (before any change)

| Check | Result |
|---|---|
| `npm run build` | ✅ passes. `/en`, `/th`, `/services`, `/services/[slug]` and legal pages are SSG (●); `/book/*` is dynamic (ƒ). |
| `npm run typecheck` | ✅ passes |
| `npm test` (vitest) | ✅ 85 files, 687 tests pass |
| `npm run lint` | ❌ 37,843 problems. Almost all come from `.claude/worktrees/**` (old agent worktrees, including their `.next/`), which `eslint.config.mjs` does not ignore. Project-only (`--ignore-pattern ".claude/**"`): **37 errors, 10 warnings**, all pre-existing. |

## 1. Lighthouse baseline

Single run per cell (Lighthouse 12.8.2, default simulated throttling; `--preset=desktop` for desktop).
Expect about ±5–10 points of run-to-run noise on mobile Performance. Raw JSON is saved in
`docs/audits/lighthouse-2026-12-10-baseline/`. Columns: Perf / A11y / Best Practices / SEO · LCP · TBT. CLS was **0** on every run.

**Live (https://siam-ez.com). This is the reference baseline.**

| Page | Mobile P/A/BP/SEO | Mobile LCP · TBT | Desktop P/A/BP/SEO | Desktop LCP |
|---|---|---|---|---|
| `/en` | 79 / 87 / 79 / 100 | 3.7 s · 420 ms | 95 / 90 / 78 / 100 | 1.4 s |
| `/th` | 70 / 87 / 79 / 100 | 4.7 s · 510 ms | 96 / 90 / 78 / 100 | 1.4 s |
| `/en/services/driver-license` | 75 / 99 / 79 / 100 | 4.4 s · 390 ms | 96 / 99 / 78 / 100 | 1.3 s |
| `/th/services/driver-license` | 62 / 99 / 79 / 100 | 4.5 s · 1,040 ms | 97 / 99 / 78 / 100 | 1.3 s |
| `/en/book/driver-license` | 61 / 96 / 79 / 66* | 3.4 s · 2,350 ms | 100 / 100 / 78 / 66* | 0.6 s |
| `/th/book/driver-license` | 52 / 96 / 79 / 66* | 7.3 s · 900 ms | 98 / 100 / 78 / 66* | 1.0 s |

**Local `next start` (:3100, same commit).** It is slower than live (no CDN, no Brotli, single Node process), so it is used only for before/after deltas.

| Page | Mobile P/A/BP/SEO | Mobile LCP · TBT | Desktop P/A/BP/SEO | Desktop LCP |
|---|---|---|---|---|
| `/en` | 62 / 87 / 79 / 92† | 10.8 s · 520 ms | 89 / 90 / 78 / 92† | 2.2 s |
| `/th` | 54 / 87 / 79 / 92† | 6.9 s · 990 ms | 91 / 90 / 78 / 92† | 2.0 s |
| `/en/services/driver-license` | 70 / 99 / 79 / 92† | 7.4 s · 260 ms | 90 / 99 / 78 / 92† | 2.0 s |
| `/th/services/driver-license` | 62 / 99 / 79 / 92† | 6.6 s · 580 ms | 92 / 99 / 78 / 92† | 1.8 s |
| `/en/book/driver-license` | 68 / 96 / 79 / 66* | 8.3 s · 320 ms | 100 / 100 / 78 / 66* | 0.7 s |
| `/th/book/driver-license` | 82 / 96 / 79 / 66* | 3.5 s · 400 ms | 100 / 100 / 78 / 66* | 0.7 s |

\* Booking pages are `noindex` on purpose (`is-crawlable` fails). This is correct, and I will not change it.
† Local only: canonical points to `https://siam-ez.com`, not `localhost`, so this is expected and not a bug.

**What Lighthouse says is wrong (consistent across runs):**
- **LCP render delay dominates mobile.** On local `/en` the hero image is downloaded by about 1.2 s but painted at 10.8 s (render delay 9.6 s; `/th` 5.8 s, service page 6.4 s). This matches P1: the hero sits in the streamed Suspense chunk *after* the footer and is only inserted by an inline script, behind GTM and app JS on a throttled CPU. Removing the public `loading.tsx` should put the hero in the initial HTML. **This is a hypothesis, to be verified by the after-run.**
- **TBT:** third-party code (GTM → GA4 + Google Ads) blocks the main thread for about 570 ms on mobile, and about 270 KiB of JS is unused (mostly gtm/gtag). I can't reduce that without changing tag config, so it is out of scope unless you approve.
- **Best Practices 78–79 everywhere:** `third-party-cookies` + `inspector-issues`, both from the Google Ads `doubleclick.net` cookie. This is the GTM configuration, not code. It is out of scope.
- Images: `modern-image-formats`, `uses-responsive-images` (P2, P7). Render-blocking CSS: 2 files, ~190 ms.
- A11y on home (87–90): `color-contrast` (A2), `aria-prohibited-attr` (A8), `heading-order` (S4), `image-redundant-alt` (A9), `target-size` (A4).

---

## 2. The 10 externally reported issues: verification

| # | Reported issue | Verdict | Evidence |
|---|---|---|---|
| 1 | Main content renders client-side behind "Loading" | **Partly true.** The content *is* server-rendered and the page is SSG (`X-Nextjs-Prerender: 1`). However, `(public)/loading.tsx` wraps every public page in a Suspense boundary, so the static HTML emits the spinner (`<span class="sr-only">Loading</span>`) inside `<main>`, then the footer, and streams the real page into a hidden `<div>` *after* the footer. It is swapped in by inline JS. Without JS (and for DOM order) the order is header → Loading → footer → H1. | `src/app/[locale]/(public)/loading.tsx:1-8`; live HTML: `<main>` at byte 12.5k, `<footer>` 12.9k, `<h1>` 22.2k |
| 2 | hero-03.png has empty alt and is a PNG | **Mostly a non-issue as stated, but the underlying problem is real.** hero-03 is a decorative 30%-opacity background under a gradient in `BookingPromoPanel`, so `alt=""` is *correct*. It already uses next/image, lazy-loaded. The real LCP image is **hero-01.png** (also decorative, `priority` set correctly). The actual problem: `next.config.ts:13` sets `images.unoptimized: true` (the Vercel Image Optimization add-on is unpaid), so next/image serves the raw PNGs: hero-01 177 KB, hero-03 231 KB, with no WebP/AVIF and no responsive sizes. | `src/components/home/PremiumHero.tsx:46-53`, `BookingPromoPanel.tsx:22-28`, `next.config.ts:10-13` |
| 3 | GTM noscript URL visible as text | **Not reproducible in code.** GTM already loads via `next/script` `afterInteractive`. The `<noscript><iframe>` is standard and hidden. Text-only crawlers and "reader" tools print the noscript iframe URL, which is probably what the reviewer saw. Optional: drop the noscript iframe (it only tracks users with JS disabled). That counts as an analytics config change, so **needs your OK**. | `src/components/seo/AnalyticsScripts.tsx:35-39, 55-69` |
| 4 | Social links are bare URLs, no icons or labels | **Already resolved.** The footer has lucide icons and `aria-label` on each. Remaining problem: the icon hit areas are 36×36 px (`p-2` + 20 px icon), below the 44 px target. | `src/components/layout/PublicFooter.tsx:65-130` |
| 5 | Copyright "Ltd.." | **Confirmed.** `companyName` ends with "Ltd." and the template appends ". ". | `src/components/layout/PublicFooter.tsx:201` + `src/config/site.ts:33` |
| 6 | Meta description ~170 chars | **Confirmed, and wider than reported.** Home EN is **192** chars (TH 146). 22 of 24 locale descriptions in `messages/*.json` fall outside 150–160 (see §4). | `messages/en.json` `home.metaDescription` etc. |
| 7 | keywords, googlebot and empty next-size-adjust meta | **Confirmed.** `keywords` comes from the root metadata and 7 pages. `googlebot` comes from `indexRobots.googleBot` and duplicates `robots`. `next-size-adjust` is injected automatically by `next/font` and cannot be removed without dropping next/font. It is harmless, so it will be left alone. | `src/app/layout.tsx:14-22`, `src/lib/seo/metadata.ts:111-121` |
| 8 | Heading hierarchy, footer before H1 | **Confirmed.** Footer `h4`s (Contact / Quick links / Legal) precede the `h1` in DOM order (because of #1) and skip h3. On the homepage, `BookingPromoPanel` and `TrackBookingPanel` use `h3` directly under an `h2`, which is fine, but the featured-card `h3`s sit beside them without a clear owner. | `PublicFooter.tsx:133,170,185`; `BookingPromoPanel.tsx:279`, `TrackBookingPanel.tsx:21` |
| 9 | No structured data | **Already resolved.** The layout emits Organization (with `sameAs`), ProfessionalService (address, geo, phone, areaServed) and WebSite. The homepage adds WebPage + BreadcrumbList, and service pages add Service + BreadcrumbList. No AggregateRating or Review is present. Gaps: no `openingHours`, because **the site publishes no business hours** (I will not invent them), and the root-level BreadcrumbList on the homepage is a single item and redundant. | `src/app/[locale]/layout.tsx:39`, `src/lib/seo/jsonld.ts` |
| 10 | Duplicated nav markup, repeated CTAs | **Confirmed.** The header renders desktop and mobile nav plus two locale toggles. The homepage has **13× "Book a Service" + 12× "Book Now"** strings in the EN HTML. CTAs visible on the homepage: header CTA, hero primary, hero widget "Continue", 4 cards × ("Book Now" + "Learn More"), promo "Book Now", mobile bar. That is about 9 primary actions. | `PublicHeader.tsx:280-285, 427-434`; `FeaturedServicesRow.tsx:229-238`; `BookingPromoPanel.tsx:295-300` |

---

## 3. Findings by category

Severity: **H** = hurts conversion, ranking or WCAG conformance site-wide; **M** = noticeable or local; **L** = polish.

### 3.1 Performance and rendering

| ID | Sev | Finding | Location | Proposed fix |
|---|---|---|---|---|
| P1 | H | Public `loading.tsx` forces a Suspense fallback into the static HTML. The real content is streamed after the footer (issue #1/#8). | `src/app/[locale]/(public)/loading.tsx` | Remove the segment-level `loading.tsx` for `(public)` (SSG pages don't need it). **This deletes a file, so it needs your OK.** Alternative that needs no deletion: move it into the few dynamic subroutes that benefit from it (vehicle/, real-estate/, sales/). |
| P2 | H | `images.unoptimized: true`, so every image is served as the original file. Hero PNGs are 170–275 KB each, with no AVIF/WebP and no srcset. | `next.config.ts:13` | Pre-generate static WebP/AVIF siblings (e.g. `hero-01-1600.webp`, `-800.webp`) with the already-installed `sharp`, and point components at them. This adds files only: no URL is removed and no new dependency. Re-enabling Vercel optimization is a billing decision (see §5). |
| P3 | M | No Thai font. Geist is loaded with `subsets: ["latin"]` only, so Thai text falls back to each OS's system font (inconsistent rendering, possible CLS on swap). | `src/lib/fonts.ts` | Add `Noto_Sans_Thai` (or `IBM_Plex_Sans_Thai`) via `next/font/google` with `subsets: ["thai"]`, `display: "swap"`, and chain it in Tailwind `fontFamily.sans`. No new package. |
| P4 | M | The whole header is a client component (search palette, dropdowns, session fetch) and every public page hydrates it. It fires `fetch('/api/auth/session')` on every page view. | `src/components/layout/PublicHeader.tsx` | Keep it as an island, but lazy-load the search palette on first interaction if bundle analysis shows weight. Measure first, then decide. |
| P5 | M | The footer is `"use client"` only for `trackEvent` onClick handlers. It hydrates on every page. | `PublicFooter.tsx:17` | Render it as a server component, with tracked links in a tiny client island. **The footer is "LOCKED" per `.cursor/rules/footer-protection.mdc`, so this needs your OK** (it changes no visuals). |
| P7 | M | Service page LCP is `driver-license-poster.png` (197 KB, `fetchpriority=high`), but a `driver-license-poster-800.webp` (76 KB) already exists next to it. Other service posters follow the same pattern. | `src/app/[locale]/(public)/services/[slug]/page.tsx` (hero image), `public/images/services/` | Use the existing `-800.webp` variants (via `cardImageSrc`-style helper) for service heroes. |
| P6 | L | An errored Suspense boundary (`<!--$!--><template data-dgst>`) appears after the footer in prod HTML, probably the concierge shell bailing out during prerender. | `(public)/layout.tsx:30` | Investigate. Make the concierge lazy and client-only so it never errors at build time. |

### 3.2 SEO and metadata

| ID | Sev | Finding | Location | Proposed fix |
|---|---|---|---|---|
| S1 | H | Meta descriptions outside 150–160 chars: home EN 192 / TH 146, services EN 169 / TH 141, about EN 185 / TH 148, contact 63/45, gallery 68/55, testimonials 68/55, driver-license 144/139, event-planning 182/138, freelancers 96/79, vehicle 63/52, account-deletion 118/95. Service pages without a dedicated key fall back to `shortDescription` or `description.slice(0,160)` (cuts mid-word). | `messages/en.json`, `messages/th.json`, `services/[slug]/page.tsx:106-121` | Rewrite to 150–160 chars using only existing facts (length fixes only). For the fallback, trim at a word boundary. Note: Thai has no spaces and renders wider, so I'll aim for 150–160 *characters* as asked, and flag any that look long in SERP previews. |
| S2 | M | Obsolete `<meta name="keywords">` (root + 7 pages) and a duplicate `googlebot` meta. | `src/app/layout.tsx:14-22`, `src/lib/seo/metadata.ts:111-121`, 7 page files | Drop `keywords` from root metadata and `buildPageMetadata`. Drop the `googleBot` field and fold `max-image-preview:large` / `max-snippet:-1` into `robots`. Keep `noindexRobots` behavior identical. |
| S3 | M | Titles are very short for some pages: "About | SiamEZ", "Contact | SiamEZ", service detail fallback "Service". These are under-optimized but not wrong. | `messages/*.json` `about.metaTitle` etc. | Make them descriptive (≤ 60 chars incl. "| SiamEZ") using existing wording. **This is copy beyond a typo or length fix, so it needs your OK.** |
| S4 | M | Heading order: footer `h4`s skip levels and precede the `h1` (P1). | `PublicFooter.tsx:133,170,185` | Change the footer column headings to `h2` with identical classes (no visual change), and fix DOM order via P1. **Locked footer, so this needs your OK.** |
| S5 | L | Generic "Learn More →" link text ×4 on homepage cards; screen-reader link lists read "Learn More, Learn More…". | `FeaturedServicesRow.tsx:233-238`, `HomeTestimonials` viewAll | Add `aria-label="Learn more about {service}"` (no visible copy change). |
| S6 | L | JSON-LD: the single-item BreadcrumbList on the homepage adds nothing. `ProfessionalService` lacks `image`, `url` and `priceRange`. | `page.tsx:118`, `jsonld.ts:74-100` | Remove the homepage breadcrumb. Add `image` (logo) and `url`, which already exist. No `priceRange` and no `openingHours` (no published data). |
| ✅ | — | Already in place: canonical + hreflang en/th/x-default via `buildPageMetadata`, `app/sitemap.ts` (allowlist, no portal/login), `app/robots.ts` (disallows /portal, /login, /admin, /book, token pages), Service + Breadcrumb JSON-LD on service pages. | | No change. |

### 3.3 Accessibility (WCAG 2.2 AA)

| ID | Sev | Finding | Location | Proposed fix |
|---|---|---|---|---|
| A1 | **H** | **Nested interactive elements site-wide.** `Button` is a client component, so `<Button asChild><Link/></Button>` used from a *server* component receives a serialized child that fails `isValidElement`. It then renders `<button><a href>`, which is invalid HTML, gives two tab stops per CTA, and announces as "button" with a nested link. Counted: **11 on /en and /th, 2 on each service page**. | `src/components/ui/button.tsx:1,46` | Remove `"use client"` from `button.tsx` (it uses only `cva`, `cn`, `forwardRef`, `cloneElement`, which are all server-safe), so `asChild` works in RSC. Verify that 0 nested `<button><a` remain. |
| A2 | **H** | Homepage category tiles: white 13–14 px text on brand accent colors fails 4.5:1 on 9 of 10 tiles (cyan 2.43, amber 2.15, orange 2.80, green 3.30, pink 3.53, red 3.76, violet 4.23, blue 4.14, indigo 4.47; only #0754E8 passes at 6.10). | `src/config/home-categories.ts`, `ServiceCategoryGrid.tsx:69` | Use the 700-shade of each hue (same hue family, ≥ 4.5:1 with white), or keep the colors on the icon chip and put the label on a white or ink background. |
| A3 | M | Mobile menu: no focus trap, no Escape-to-close, no `aria-controls`, focus not returned to the toggle, and the toggle label "Toggle menu" is not localized. | `PublicHeader.tsx:287-305` | Add `aria-controls`, Escape handler, focus trap while open, return focus on close, and a localized label. |
| A4 | M | Tap targets under 44 px: header locale pills (~20 px tall), login/user icon 36 px, hamburger 40 px, footer social icons 36 px, card buttons `size="sm"` 36 px, homepage widget step labels at 11 px. | `PublicHeader.tsx:217-233, 271-295`; `PublicFooter.tsx:66-129`; `button.tsx:23` | Raise to `min-h-11 min-w-11` (44 px). Footer change needs your OK because the footer is locked. |
| A5 | M | Hero booking widget error: only a red border plus `aria-invalid`. There is no visible message and no `aria-describedby`/live region. The step indicator is decorative only (no `aria-current`). | `HeroBookingWidget.tsx:101-121, 73-91` | Add an inline error message (`role="alert"`, linked via `aria-describedby`) using an existing i18n "required" string, and `aria-current="step"` on step 1. Submission is unchanged. |
| A6 | M | Untranslated UI strings in TH: "Booking steps" (widget aria-label), "Step X of Y" and "Booking progress" (wizard), "Booking · {service}" (booking header), "Toggle menu", "User menu". Service names in the TH homepage widget come from the DB in English. | `HeroBookingWidget.tsx:73`, `WizardProgress.tsx:24-41`, `BookingHeader.tsx:42`, `PublicHeader.tsx:242,289` | Move them to `messages/*.json` (copy is identical in EN). The DB service names are content and are flagged in §5. |
| A7 | L | No global `:focus-visible` style. Components each opt in, and some links (header utility bar, footer links, nav pills) have no visible focus ring beyond the browser default on a dark navy background. | `src/app/globals.css` | Add a base `:focus-visible` outline in the brand yellow for links and buttons on dark surfaces. |
| A8 | L | Testimonial star rows use `aria-label` on a plain `<div>` (prohibited ARIA, flagged by Lighthouse). | `src/components/home/HomeTestimonials.tsx:34` | Add `role="img"`. |
| A9 | L | Header logo has `alt="SiamEZ"` **and** an sr-only "SiamEZ", so it is announced twice (`image-redundant-alt`). | `PublicHeader.tsx:146-154` | Keep the alt and drop the sr-only span. |
| ✅ | — | Skip link works (`SkipLink` → `#main-content`, `tabIndex=-1`). Form inputs in the wizard have `<label htmlFor>` + `aria-invalid`, and the wizard has a progressbar + `aria-current`. Decorative hero images correctly use `alt=""`. | | No change. |

### 3.4 Design / UI and UX / conversion

| ID | Sev | Finding | Location | Proposed fix |
|---|---|---|---|---|
| D1 | H | CTA overload on the homepage (about 9 primary-styled actions, see #10). The "Book Now" yellow primary competes with the hero, and each featured card has 2 buttons. | `page.tsx`, `FeaturedServicesRow.tsx`, `BookingPromoPanel.tsx` | One primary per section: hero = "Book a Service" (yellow) + "Chat on LINE" (secondary). Cards become a single whole-card link to the service page, with "Book" kept as a text link (or removed, **your call**). The promo panel CTA becomes the secondary style. The header CTA stays. |
| D2 | M | Secondary CTA styles are inconsistent: the hero LINE button is a hand-rolled `<a>` with its own classes. Other secondaries use `outline`, and the mobile bar LINE uses `bg-siam-blue`. | `PremiumHero.tsx:86-94`, `MobileBookBar.tsx:161-170` | Add one `variant="line"` / `secondary-on-dark` to `buttonVariants` and use it everywhere for "Chat on LINE". |
| D3 | M | Raw hex values bypass tokens: `#EEF5FF`, `#101C55`, `#52648A`, `#041248`, `#64748B`, `#DCE6F5`, `#0535B5`… All have token equivalents (`siam-ink`, `siam-ink-muted`, `siam-surface`…). | `ServiceCategoryGrid.tsx:45-50`, `PublicHeader.tsx:118`, `WizardProgress.tsx`, `BookingHeader.tsx`, `PremiumHero.tsx:54` | Replace with existing tokens. Add 1–2 tokens only where no equivalent exists. |
| D4 | M | The sticky mobile LINE + Book bar exists **only on the homepage**. Service pages (where intent is highest) have none. | `src/components/home/MobileBookBar.tsx`, `page.tsx:236-237` | Reuse `MobileBookBar` on service detail pages (Book → `/book/{slug}`), with the same bottom spacer so it never covers the footer. |
| D5 | L | Nav item "Booking" → `/services` duplicates "Services → All services". Header + hero + mobile bar all say "Book a Service". | `src/config/site.ts:80` | Leave it (removing a nav item changes IA). Flagged for your decision. |
| D6 | L | Language toggle **already keeps the current path** (`href={pathname} locale=…`) but drops query strings (e.g. `/services?category=…`). | `PublicHeader.tsx:219-233, 374-389` | Preserve `useSearchParams()` on switch. |
| D7 | L | Responsive check at 360/768/1280/1440 is still to do visually after the fixes (Thai wrapping in category tiles uses `line-clamp-2`, which can truncate long Thai labels). | `ServiceCategoryGrid.tsx:75` | Verify with screenshots during the UI pass. Relax to 3 lines for `th` if needed. |

### 3.5 Tooling

| ID | Sev | Finding | Fix |
|---|---|---|---|
| T1 | M | `npm run lint` lints `.claude/worktrees/**`, so it reports about 37.8k errors and the gate is unusable. | Add `".claude/**"` to `ignores` in `eslint.config.mjs` (backup first). The 37 project errors stay pre-existing. I will only make sure I add none. |

---

## 4. Items that need your decision before I touch them

1. **Delete `src/app/[locale]/(public)/loading.tsx`** (P1), or relocate it to dynamic subroutes. This is the fix for issues #1 and #8.
2. **Footer is marked LOCKED** (`.cursor/rules/footer-protection.mdc`). The fixes I'd make there have no visual change: "Ltd.." typo, h4→h2, 44 px social hit areas, server-render with a tracking island. OK to edit?
3. **GTM noscript iframe:** keep it (recommended, harmless) or remove it?
4. **Featured cards:** drop the per-card "Book Now" button (card links to the service page), or keep both actions?
5. **Meta titles (S3):** OK to make About/Contact/etc. titles descriptive, beyond pure length fixes?
6. **Image optimization:** proceed with pre-generated static WebP files via the installed `sharp` (adds files under `public/`, removes none)?

## 5. Out of scope, for your decision (not planned)

- Thai service names in the booking widget and service list come from the DB in English (content/data).
- Service detail pages hard-code English marketing copy for some services, even on `/th` (`services/[slug]/page.tsx:129-217`).
- Re-enabling Vercel Image Optimization (paid add-on) would replace P2's manual WebP files.
- No business hours are published anywhere, so `openingHours` can't be added to JSON-LD until you supply them.
- 37 pre-existing lint errors in project code.

## 6. Proposed commit order (after approval)

1. `perf:` P1, P2, P3, P6, P7 (+ P5 if the footer is approved), T1
2. `seo:` S1, S2, S4, S5, S6 (+ S3 if approved), issue #5 typo
3. `a11y:` A1–A9
4. `ui:` D1–D4, D6, D7

After each: `npm run build`, `npm run lint` (project), `npm run typecheck`, `npm test`. At the end: the same Lighthouse matrix, plus JSON-LD extraction and validation.

---

## Results (2026-12-10, after commits 234ee60..4661342)

Local production build (`next start`, port 3100), Lighthouse 12 via `npx lighthouse@12`, default mobile/desktop presets.
Same pages and same machine as the baseline. One run per cell, so mobile perf varies by about ±5.

| Page | Mobile P/A/BP/SEO before → after | Desktop P/A/BP/SEO before → after | Mobile LCP |
|---|---|---|---|
| /en | 62/87/79/92 → **74/100/79/92** | 89/90/78/92 → **99/100/78/92** | 10.8 → 4.9 s |
| /th | 54/87/79/92 → **73/100/79/92** | 91/90/78/92 → **98/100/78/92** | 6.9 → 5.4 s |
| /en/services/driver-license | 70/99/79/92 → **75/100/79/92** | 90/99/78/92 → **99/100/78/92** | 7.4 → 4.8 s |
| /th/services/driver-license | 62/99/79/92 → **74/100/79/92** | 92/99/78/92 → **99/100/78/92** | 6.6 → 4.9 s |
| /en/book/driver-license | 68/96/79/66 → **85/100/79/66** | 100/100/78/66 → 100/100/78/66 | 8.3 → 3.7 s |
| /th/book/driver-license | 82/96/79/66 → **85/100/79/66** | 100/100/78/66 → 100/100/78/66 | 3.5 → 3.7 s |

- Local SEO 92: the canonical points to https://siam-ez.com (correct in production). Live baseline SEO was 100.
- Booking SEO 66: the booking pages are intentionally `noindex`.
- BP 78/79: Google Ads third-party cookie from the GTM container (out of scope).
- Live scores are not re-measured: the changes are not deployed.

JSON-LD validated in the built HTML:
- all blocks parse;
- required properties are present;
- no AggregateRating, Review or Rating;
- BreadcrumbList is on every indexable inner page;
- Organization now has `logo`.
