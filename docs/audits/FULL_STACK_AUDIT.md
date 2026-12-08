# SiamEZ WebNG — Full-Stack Audit

**Date:** 2026-12-08 · **Branch audited:** `claude-version` (from `e218b4f`) · **Scope:** whole repository
**Companion docs:** [IMPLEMENTATION_REPORT.md](./IMPLEMENTATION_REPORT.md) · [../ROADMAP.md](../ROADMAP.md)
**Prior audits (still relevant, not repeated here):** `docs/siamez-2.0/AUDIT.md`, `PLATFORM-2.1-AUDIT.md`, `PLATFORM-2.1-SECURITY.md`, `docs/AUDIT-PERFORMANCE-CONVERSION.md`

This audit verified earlier claims against the code rather than restating them, and concentrated on what is actually exploitable or measurable today.

---

## 1. Overall assessment

| Area | Rating | Summary |
|---|---|---|
| Architecture | **Good** | Clear layering (`app` → `actions`/`api` → `lib/domain` → `data-access` → Prisma). Zod at most boundaries. 1,140 source files, 111 API routes, 161 pages, 42 server-action modules, 112 Prisma models, 224 indexes. |
| Security | **Was critical → now good, with known gaps** | Four critical/high auth and data-exposure defects found and fixed (§3). Remaining: public blob storage for identity documents, in-memory rate limits, no CSP. |
| Performance | **Fair → improved** | Image optimisation is disabled platform-wide; the largest wins were oversized static images, now fixed for logo + service cards. |
| UX/UI | **Good** | Recent commits already redesigned booking wizard, portal dashboard, admin command center and Work Center. No wholesale redesign warranted; targeted fixes only. |
| SEO | **Good** | Locale-aware metadata, hreflang, JSON-LD (Organization / LocalBusiness / WebSite), sitemap, private-path robots rules. Two token routes were indexable (fixed). |
| Accessibility | **Fair → improved** | Semantic layouts, `lang` set per locale, 44 px touch targets common. Missing skip links and reduced-motion handling for Framer Motion (fixed). |
| Quality gates | **Was broken → fixed** | `npm run lint` linted `.next/` (43,846 problems) so the gate was meaningless; 1 stale unit test. Typecheck clean. |
| Dependencies | **Was critical → 1 high** | `npm audit --omit=dev`: 24 vulns (4 critical) → 1 high (zod v3, needs major upgrade). |

**Readiness:** suitable for continued production use once this branch is reviewed and deployed. The two remaining high-priority items (private document storage, distributed rate limiting) need infrastructure decisions — see §8.

---

## 2. Architecture overview

- **Stack:** Next.js 16 (App Router, webpack dev), React 18, TypeScript strict, Tailwind 3, next-intl (en/th, locale-prefixed), Auth.js v5 (JWT sessions; Credentials + Google/Facebook/LINE), Prisma 6 on PostgreSQL (Neon in prod, pooled + direct URLs), Vercel Blob, Stripe + Omise + PromptPay/manual payments, Resend email, Pusher (chat), Expo push, Chatwoot, GTM/GA4.
- **Surfaces:** public marketing + booking (`/[locale]/(public)`, `/book`, `/booking`, `/checkout`), customer/freelancer/company portal (`/portal`), admin/back-office (`/admin`, Work Center, finance, assistant), public staff calendar, mobile API (`/api/v1/*` Bearer JWT + legacy `/api/*`).
- **Auth model:** web uses Auth.js session cookie; mobile uses HMAC JWT (`API_JWT_SECRET`). `resolveApiUserId` accepts either. Role checks live in layouts and `require*` helpers; middleware only checks cookie presence.
- **Deploy:** `vercel-build` runs `scripts/migrate-deploy.sh` (Prisma migrate on direct URL) then `next build`. Four Vercel crons. GitHub Actions `qa-gates.yml` runs typecheck + unit tests.

---

## 3. Critical & high findings (security)

Severity: **C**ritical / **H**igh / **M**edium / **L**ow. Complexity: S (hours) / M (days) / L (weeks).

| ID | Sev | Finding | Business impact | Fix | Cx | Status |
|---|---|---|---|---|---|---|
| **SEC-01** | **C** | `getApiUser()` trusted an `x-api-user-id` request header. Middleware only sets it for 4 prefixes (`/api/cases`, `/invoices`, `/documents`, `/payments`) and forwarded client headers unchanged everywhere else. Any client could send `x-api-user-id: <id>` to `/api/admin/jobs`, `/api/freelancer/*`, `/api/auth/me`, `/api/push/*`, `/api/documents/upload` etc. and act as that user — `requireApiStaff` needed no token at all. User ids are exposed via public profiles. | Admin impersonation, full customer data access, account takeover. | Always verify the Bearer JWT; middleware strips inbound `x-api-user-id`. Tests codify the attack. | S | **Fixed** |
| **SEC-02** | **C** | Web session callback never checked `user.active`. Deactivated/fired staff and banned users kept full access for up to 7 days (JWT `maxAge`). Mobile JWT path did check. | Ex-staff retain admin access to customer PII and finance. | Session callback returns a user-less session for inactive/deleted users; also narrowed the per-request query to a `select` (no `passwordHash` loaded on every request). | S | **Fixed** |
| **SEC-04** | **C** | Registration (web action + `/api/auth/register`) immediately ran `linkGuestCasesToUser`, moving every guest booking with that email — plus uploaded passports/licences and invoices — into the new account, and wiping the guest's name/phone/checkout token. No email verification exists. | Anyone could register with a customer's email and take over their bookings and identity documents; the real customer is locked out. | Signup now emails a one-time, hashed, 72 h claim link (bound to the user id). Following it links bookings and sets `emailVerified`. Portal shows pending/done banners. | M | **Fixed** |
| **SEC-03** | **H** | Google/Facebook/LINE configured with `allowDangerousEmailAccountLinking`. Any OAuth identity asserting an admin's email would auto-link into the admin account. | Admin takeover via a provider with weak email verification. | `signIn` policy: refuse unverified Google emails, inactive users, and first-time auto-link into admin/staff accounts. Customers keep the convenience. | S | **Fixed** |
| **SEC-05** | **H** | All uploads — including passports and driving licences — are stored with `access: "public"` on Vercel Blob; admin UI links raw blob URLs. URLs are unguessable (random suffix) but permanent bearer links: anyone who obtains one (forwarded email, browser history, logs) can read the document forever. | Identity-document exposure; PDPA risk. | Move identity documents to private storage behind an authorised proxy route with short-lived signed URLs. In-repo comment says `@vercel/blob@2.2.0` only supports public; latest is 2.9.0 — verify private-store support or use S3/R2 with presigned GETs. | M–L | **Open — needs infra decision** |
| **SEC-06** | **H** | Five upload paths trusted browser MIME type / filename: booking-wizard document upload (passports), mobile `/api/documents/upload` (no type check at all), chat upload (×2), job-tracking upload, client job documents. HTML/SVG/executables could be stored as "passport.pdf". | Malware/phishing hosted on SiamEZ storage, delivered to staff. | Shared `fileContentMatches()` magic-byte check on every path. | S | **Fixed** |
| **SEC-07** | **M** | `POST /api/documents` stored any client-supplied `storageKey`; staff see it as a download link. 500 responses echoed internal error messages (also `/api/auth/register`, `/api/documents/upload`). | Staff-targeted phishing links; information leakage. | Allow-list Vercel Blob HTTPS hosts (`mock://` in dev only); generic 500 messages, details to logs. | S | **Fixed** |
| **SEC-08** | **M** | Rate limiting is an in-memory `Map` per serverless instance (documented before). It also never evicted expired buckets → unbounded memory on warm instances. Registration had no limit at all (each signup sends 2 emails). | Brute-force/credential-stuffing only weakly throttled; email bombing. | Added eviction + hard cap and a register limit (10/h/IP). Distributed limiter (Upstash/Redis) still recommended. | S / M | **Partly fixed** |
| **SEC-09** | **M** | Web credentials sign-in (`/api/auth/callback/credentials`) is not rate-limited; only the mobile `/api/auth/login` is. `authorize` returns early for unknown emails (timing-based enumeration). | Password guessing against staff accounts. | Wrap the Auth.js POST handler with a limiter keyed on IP + email; constant-time dummy bcrypt compare. | S | Open (roadmap) |
| **SEC-10** | **M** | No `Content-Security-Policy` header. Other headers present (nosniff, SAMEORIGIN, referrer, permissions). | XSS blast radius not contained. | Add CSP in report-only mode first (GTM, Stripe, Pusher, Chatwoot, Leaflet tiles need allow-listing). | M | Open (roadmap) |
| **SEC-11** | **L** | `/api/client/jobs/[id]/documents` uploads to Blob *before* `submitClientJobDocument` checks job ownership → authenticated users can write orphan blobs under any job path (not readable via the app). | Storage abuse. | Check ownership before `put()`. | S | Open |
| **DEP-01** | **C→H** | `npm audit --omit=dev`: 24 vulns incl. critical in `next@16.1.6` and `@auth/core`. | Known CVEs in framework/auth. | `npm audit fix` (semver-compatible): next 16.5.1, next-auth beta.32, @auth/core 0.41.3, next-intl 4.17.1, undici, etc. Remaining: `zod <4.6.6` (high, needs v3→v4 migration). | S / M | **Mostly fixed** |
| **DEP-02** | **L** | `prisma` CLI 6.12.0 vs `@prisma/client` 6.19.2; `eslint-config-next` 15.0.3 vs `next` 16. | Subtle generate/lint drift. | Align versions in a dedicated dependency PR. | S | Open |

### Privacy

| ID | Sev | Finding | Fix | Status |
|---|---|---|---|---|
| **PRIV-01** | **H** | `/staff-calendar` + `/api/public-calendar` are intentionally unauthenticated (commit `8a7682a`) with a strict field allow-list, but still expose case numbers, job `location`, province, schedule and staff first names to anyone. Job location is often a customer's address. | Protect with a rotating shared link token or staff login; or drop `location` from the public payload. Business decision required. | Open — **owner decision** |
| **PRIV-02** | **M** | GTM/GA load on every page, so secret path tokens (`/licence-upload/<token>`, `/driving-licence/track/<token>`, `/jobs/saved/<token>`) were sent to Google as `page_location`. Guest checkout `?token=` likewise. | Analytics now skipped on the three token-path routes. For checkout, add a GTM variable that strips `token` from `page_location` (GTM-side change, may affect Ads conversion setup). | Partly fixed |

---

## 4. Performance findings

| ID | Sev | Finding | Evidence | Fix | Status |
|---|---|---|---|---|---|
| **PERF-01** | **H** | `images.unoptimized: true` (Vercel Image Optimization returned 402 without the add-on), so `next/image` serves originals. Header logo: a 1536×1024, **529 KB** PNG, `priority`-preloaded on **every page** (header + footer) to render ~40 px tall. Booking wizard: 1024², **718 KB** PNG for a 36 px icon. | `sharp` metadata; component props | Pre-sized WebP: header/footer/sidebars 13 KB, hero 43 KB, wizard 4 KB (**−97%/−99%**). | **Fixed** |
| **PERF-02** | **H** | Service cards (home + services grid) load 12 posters totalling **5.4 MB** for 160 px-tall thumbnails. | file sizes | 800 px WebP derivatives: **1.3 MB** (−76%) via `cardImageSrc()`. | **Fixed** |
| **PERF-03** | **M** | No index on `Case(guest_email, is_guest)`; guest lookups seq-scan `cases`. | schema | Additive `CREATE INDEX IF NOT EXISTS` migration. | **Fixed (applies on next deploy)** |
| **PERF-04** | **M** | Auth.js `session` callback runs a full `user.findUnique` (all columns, incl. `passwordHash`) on every authenticated request. | `src/auth.ts` | Narrow `select`. A short-TTL cache would remove the query entirely. | Partly fixed |
| **PERF-05** | **M** | ~40 other public images over 300 KB (vehicle gallery JPGs ≤1.1 MB, gallery photos). A 15 MB promo MP4 (already `preload="metadata"` + poster — acceptable). | `find public -size +300k` | Batch-convert remaining gallery images; consider enabling paid image optimisation or a free loader (Cloudflare Images / Blob + sharp at upload time). | Open |
| **PERF-06** | **L** | Framer Motion is confined to 3 client components and Leaflet is not on public landing pages — bundle discipline is good. `LazyAiConciergeShell` already lazy-loads the concierge. | imports | none | OK |

Core Web Vitals were **not** measured in a browser against production in this pass (no field data access). The image fixes target LCP directly (the logo was a `priority` preload competing with the real LCP element on every page). Recommend capturing a Lighthouse/CrUX baseline after deploy.

---

## 5. UX/UI findings

The last five commits already delivered: a four-stage booking wizard redesign, simplified customer portal, branded admin command center and a unified Work Center. This audit therefore avoided redesign-for-its-own-sake and focused on defects.

| ID | Sev | Finding | Status |
|---|---|---|---|
| UX-01 | M | No message told new users that earlier guest bookings exist / were added. | Fixed (portal banner, en + th) |
| UX-02 | L | Design tokens (`siam-blue`, `siam-navy`, `siam-surface`, radii `rounded-siam-xl`, `shadow-soft/card`) exist but several screens still use raw hex (`bg-[#F4F8FF]`, `text-[#2c54c6]`, `border-[#DCE6F5]`). | Roadmap: token sweep |
| UX-03 | L | Two booking entry routes coexist (`/book/[service-slug]` wizard and `/booking/[serviceSlug]`). Both work; consolidating would simplify analytics and maintenance. | Roadmap |
| UX-04 | L | Admin staff are now refused first-time OAuth auto-linking (SEC-03); they must sign in with password. Communicate to staff. | Note |

---

## 6. SEO findings

| ID | Sev | Finding | Status |
|---|---|---|---|
| SEO-01 | M | `/[locale]/licence-upload/[token]` and `/[locale]/driving-licence/track/[token]` had no `noindex`, were not in robots rules, and were cacheable. | Fixed: `X-Robots-Tag: noindex, nofollow` + `Cache-Control: private, no-store` for all token routes + checkout (verified on a production build). The global `strict-origin-when-cross-origin` referrer policy already keeps token paths from leaking cross-site. |
| SEO-02 | — | Preserved: canonical host redirect (www → apex), hreflang, Organization / LocalBusiness / WebSite JSON-LD, sitemap, `PRIVATE_PATHS` robots list, `NEXT_PUBLIC_NOINDEX` kill switch. | Unchanged |
| SEO-03 | L | JSON-LD `image` points to the 529 KB `logo.png`; fine for crawlers, kept as-is (email and OG also use originals). | Note |

---

## 7. Accessibility findings

| ID | Sev | Finding | Status |
|---|---|---|---|
| A11Y-01 | M | No "skip to main content" link on any shell (WCAG 2.4.1). | Fixed for public, portal and admin shells (en/th) |
| A11Y-02 | M | Framer Motion animations ignored `prefers-reduced-motion` (CSS rule only covered CSS animations). | Fixed globally via `MotionGlobalConfig.skipAnimations` |
| A11Y-03 | L | `aria-required` on a `button` role in `ClientSearchSelect` (unsupported attribute). | Open (lint) |
| A11Y-04 | L | Raw-hex colours bypass contrast-checked tokens (see UX-02). | Roadmap |

---

## 8. Backend, database & infrastructure findings

| ID | Sev | Finding | Status |
|---|---|---|---|
| BE-01 | H | `npm run lint` included `.next/**` → 43,846 problems; lint could never pass and CI does not run it. | Fixed (ignores). Now 46 real problems (36 errors), mostly unused vars and empty interfaces. |
| BE-02 | M | Lint is not part of `qa-gates.yml`. | Roadmap: add once remaining 36 errors are cleared |
| BE-03 | M | Several routes still hand-roll JSON shapes (`{error}` vs `{success,error}` vs `ok()/fail()`). | Roadmap: converge on `lib/api-response` |
| BE-04 | M | Older migrations contain MySQL syntax (documented in AGENTS.md); fresh environments must use `db push`. | Roadmap: squash/baseline migrations |
| BE-05 | L | Prisma CLI/client mismatch; `eslint-config-next@15` with Next 16. | Roadmap |
| BE-06 | L | No APM/error tracking (Sentry etc.) — previously documented; still missing. | Roadmap |
| **BE-07** | **H** | Every Bearer-JWT route returned **500** for expired/invalid tokens: `verifyApiJwt` throws `"Token expired"` / `"Invalid token…"` but routes map only `"Unauthorized"` to 401. The mobile app cannot distinguish "log in again" from a server fault. | Fixed centrally in `getApiUser` / `requireBearerApiUser` (missing server secret stays 500). Verified: `/api/auth/me` now 401. |
| INF-01 | — | Production/preview separation: admin-bypass refuses to run on Vercel prod/preview or `NODE_ENV=production` (verified). Cron routes check `CRON_SECRET` (tests exist). Stripe/Omise webhooks verify signatures. | OK |

---

## 9. What was verified as solid

- Server Actions: all 42 modules gate on `requireAuth`/`requireStaff`/role helpers or are deliberately anonymous-scoped (`password-reset`, `saved-searches` via `resolveEngagementOwner`).
- Document attach authorisation (`assertCanAttachDocumentToCase`), public-registration role mapping (no client-chosen admin/staff), cron secret checks, webhook signature checks, password-reset tokens hashed + single-use, account-deletion endpoint non-enumerating.
- Existing test suite: 73 files / 584 tests before this work.
